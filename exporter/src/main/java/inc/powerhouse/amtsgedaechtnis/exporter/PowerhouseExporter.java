package inc.powerhouse.amtsgedaechtnis.exporter;

import io.camunda.zeebe.exporter.api.Exporter;
import io.camunda.zeebe.exporter.api.ExporterException;
import io.camunda.zeebe.exporter.api.context.Context;
import io.camunda.zeebe.exporter.api.context.Controller;
import io.camunda.zeebe.exporter.api.context.ScheduledTask;
import io.camunda.zeebe.protocol.record.Record;
import io.camunda.zeebe.protocol.record.RecordType;
import io.camunda.zeebe.protocol.record.ValueType;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.EnumSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;

/**
 * Zeebe exporter that ships every relevant record (as {@code record.toJson()}) to the Powerhouse
 * amtsgedaechtnis GraphQL subgraph via the {@code ingestZeebeRecords} mutation.
 *
 * <p>At-least-once: the exporter position is only advanced after the receiver acknowledged a
 * batch. Duplicates after a restart are expected; the receiver dedupes by position.
 *
 * <p>All callbacks run on the exporter's actor thread, so no synchronisation is needed.
 */
public class PowerhouseExporter implements Exporter {

  static final String DEFAULT_URL = "http://127.0.0.1:7633/graphql/amtsgedaechtnis-api";
  static final String MUTATION =
      "mutation Ingest($records: [String!]!) { ingestZeebeRecords(records: $records) {"
          + " accepted lastPosition } }";

  static final Set<ValueType> ACCEPTED_VALUE_TYPES =
      Collections.unmodifiableSet(
          EnumSet.of(
              ValueType.PROCESS_INSTANCE,
              ValueType.PROCESS_INSTANCE_CREATION,
              ValueType.USER_TASK,
              ValueType.VARIABLE,
              ValueType.DECISION_EVALUATION,
              ValueType.PROCESS,
              ValueType.INCIDENT,
              ValueType.JOB,
              // deletion / batch operation audit trail
              ValueType.HISTORY_DELETION,
              ValueType.RESOURCE_DELETION,
              ValueType.BATCH_OPERATION_CREATION,
              ValueType.BATCH_OPERATION_INITIALIZATION,
              ValueType.BATCH_OPERATION_EXECUTION,
              ValueType.BATCH_OPERATION_CHUNK,
              ValueType.BATCH_OPERATION_LIFECYCLE_MANAGEMENT,
              ValueType.BATCH_OPERATION_PARTITION_LIFECYCLE));

  private static final long WARN_INTERVAL_NANOS = Duration.ofSeconds(5).toNanos();

  private record Entry(long position, String json) {}

  private final ArrayDeque<Entry> buffer = new ArrayDeque<>();

  private Logger log;
  private Controller controller;
  private HttpClient http;
  private ScheduledTask flushTask;
  private boolean closed;

  private URI url;
  private int batchSize;
  private Duration flushInterval;
  private int maxBufferSize;
  private Duration requestTimeout;
  private Set<String> bpmnProcessIds;

  /** highest position handed to export(), buffered or dropped */
  private long highestSeenPosition = -1;

  private long lastAckedPosition = -1;
  private long lastFailureNanos;
  private boolean failing;
  private long lastWarnNanos;
  private int suppressedWarnings;

  @Override
  public void configure(Context context) {
    log = context.getLogger();
    final Map<String, Object> args =
        context.getConfiguration().getArguments() == null
            ? Map.of()
            : context.getConfiguration().getArguments();

    url = URI.create(stringArg(args, "url", DEFAULT_URL));
    batchSize = intArg(args, "batchSize", 50);
    flushInterval = Duration.ofMillis(intArg(args, "flushIntervalMs", 300));
    maxBufferSize = Math.max(intArg(args, "maxBufferSize", 5000), batchSize);
    requestTimeout = Duration.ofMillis(intArg(args, "requestTimeoutMs", 10_000));
    bpmnProcessIds = listArg(args.get("bpmnProcessIds"));

    context.setFilter(
        new Context.RecordFilter() {
          @Override
          public boolean acceptType(RecordType recordType) {
            return recordType == RecordType.EVENT;
          }

          @Override
          public boolean acceptValue(ValueType valueType) {
            return ACCEPTED_VALUE_TYPES.contains(valueType);
          }
        });

    log.info(
        "Configured amtsgedaechtnis exporter: url={}, batchSize={}, flushIntervalMs={},"
            + " maxBufferSize={}, bpmnProcessIds={}",
        url,
        batchSize,
        flushInterval.toMillis(),
        maxBufferSize,
        bpmnProcessIds.isEmpty() ? "<all>" : bpmnProcessIds);
  }

  @Override
  public void open(Controller controller) {
    this.controller = controller;
    this.lastAckedPosition = controller.getLastExportedRecordPosition();
    if (http == null) {
      http =
          HttpClient.newBuilder()
              .version(HttpClient.Version.HTTP_1_1)
              .connectTimeout(Duration.ofSeconds(2))
              .build();
    }
    scheduleFlush();
  }

  @Override
  public void export(Record<?> record) {
    final long position = record.getPosition();
    // Records are reused by Zeebe; copy what we need right away.
    final String json = record.toJson();

    if (!matchesProcessFilter(json)) {
      highestSeenPosition = Math.max(highestSeenPosition, position);
      if (buffer.isEmpty()) {
        ack(position);
      }
      return;
    }

    if (buffer.size() >= maxBufferSize) {
      flushAll();
      if (buffer.size() >= maxBufferSize) {
        throw new ExporterException(
            "amtsgedaechtnis exporter buffer full ("
                + buffer.size()
                + " records); receiver at "
                + url
                + " is not accepting, retrying record at position "
                + position
                + " later");
      }
    }

    buffer.addLast(new Entry(position, json));
    highestSeenPosition = Math.max(highestSeenPosition, position);

    if (buffer.size() >= batchSize && !inBackoff()) {
      flushAll();
    }
  }

  @Override
  public void close() {
    closed = true;
    if (flushTask != null) {
      flushTask.cancel();
      flushTask = null;
    }
    if (!buffer.isEmpty() && controller != null) {
      flushAll();
      if (!buffer.isEmpty()) {
        log.warn(
            "Closing with {} unexported records; they will be re-exported after restart",
            buffer.size());
      }
    }
  }

  // ---------------------------------------------------------------------------------------------

  int bufferedRecords() {
    return buffer.size();
  }

  private void scheduleFlush() {
    if (!closed) {
      flushTask = controller.scheduleCancellableTask(flushInterval, this::onFlushTick);
    }
  }

  private void onFlushTick() {
    try {
      flushAll();
    } finally {
      scheduleFlush();
    }
  }

  private boolean inBackoff() {
    return failing && System.nanoTime() - lastFailureNanos < flushInterval.toNanos();
  }

  /** Sends batches until the buffer is empty or a batch fails. */
  private void flushAll() {
    while (!buffer.isEmpty()) {
      if (!flushBatch()) {
        return;
      }
    }
  }

  private boolean flushBatch() {
    final int n = Math.min(batchSize, buffer.size());
    final List<Entry> batch = new ArrayList<>(n);
    final var it = buffer.iterator();
    for (int i = 0; i < n; i++) {
      batch.add(it.next());
    }

    final String failure = send(batch);
    if (failure != null) {
      onFailure(failure, batch.size());
      return false;
    }

    for (int i = 0; i < n; i++) {
      buffer.removeFirst();
    }
    final long lastInBatch = batch.get(n - 1).position();
    // If everything is out, also cover records that were dropped by the process filter after it.
    final long ackPosition =
        buffer.isEmpty() ? Math.max(lastInBatch, highestSeenPosition) : lastInBatch;
    ack(ackPosition);
    if (failing) {
      log.info("amtsgedaechtnis receiver reachable again at {}", url);
    }
    failing = false;
    suppressedWarnings = 0;
    log.info("exported {} records up to position {}", n, lastInBatch);
    return true;
  }

  private void ack(long position) {
    if (position > lastAckedPosition) {
      controller.updateLastExportedRecordPosition(position);
      lastAckedPosition = position;
    }
  }

  private void onFailure(String reason, int batchLen) {
    failing = true;
    final long now = System.nanoTime();
    lastFailureNanos = now;
    if (now - lastWarnNanos >= WARN_INTERVAL_NANOS || lastWarnNanos == 0) {
      log.warn(
          "Failed to export batch of {} records ({} buffered) to {}: {}{}",
          batchLen,
          buffer.size(),
          url,
          reason,
          suppressedWarnings > 0 ? " (" + suppressedWarnings + " similar failures suppressed)" : "");
      lastWarnNanos = now;
      suppressedWarnings = 0;
    } else {
      suppressedWarnings++;
      log.debug("Failed to export batch to {}: {}", url, reason);
    }
  }

  /** Returns null on success, otherwise a failure description. */
  private String send(List<Entry> batch) {
    final String body = requestBody(batch.stream().map(Entry::json).toList());
    final HttpResponse<String> response;
    try {
      response =
          http.send(
              HttpRequest.newBuilder(url)
                  .timeout(requestTimeout)
                  .header("content-type", "application/json")
                  .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                  .build(),
              HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return "interrupted";
    } catch (Exception e) {
      return e.getClass().getSimpleName() + ": " + e.getMessage();
    }
    return checkResponse(response.statusCode(), response.body());
  }

  static String requestBody(List<String> recordJsons) {
    final StringBuilder sb = new StringBuilder(256);
    sb.append("{\"query\":");
    Json.appendQuoted(sb, MUTATION);
    sb.append(",\"variables\":{\"records\":[");
    boolean first = true;
    for (String json : recordJsons) {
      if (!first) {
        sb.append(',');
      }
      first = false;
      Json.appendQuoted(sb, json);
    }
    sb.append("]}}");
    return sb.toString();
  }

  /** Returns null when the GraphQL response signals success, otherwise a failure description. */
  static String checkResponse(int status, String body) {
    if (status != 200) {
      return "HTTP " + status + ": " + abbreviate(body);
    }
    final Object parsed;
    try {
      parsed = Json.parse(body == null ? "" : body);
    } catch (IllegalArgumentException e) {
      return "unparseable response: " + abbreviate(body);
    }
    if (!(parsed instanceof Map<?, ?> top)) {
      return "response is not an object: " + abbreviate(body);
    }
    if (top.containsKey("errors")) {
      return "GraphQL errors: " + abbreviate(body);
    }
    if (!(top.get("data") instanceof Map<?, ?> data) || data.get("ingestZeebeRecords") == null) {
      return "data.ingestZeebeRecords missing: " + abbreviate(body);
    }
    return null;
  }

  private boolean matchesProcessFilter(String json) {
    if (bpmnProcessIds.isEmpty()) {
      return true;
    }
    final String id = processIdOf(json);
    return id == null || id.isEmpty() || bpmnProcessIds.contains(id);
  }

  /** bpmnProcessId of the record value (processId for HISTORY_DELETION), or null if none. */
  static String processIdOf(String recordJson) {
    final Object parsed;
    try {
      parsed = Json.parse(recordJson);
    } catch (IllegalArgumentException e) {
      return null;
    }
    if (parsed instanceof Map<?, ?> rec && rec.get("value") instanceof Map<?, ?> value) {
      if (value.get("bpmnProcessId") instanceof String s) {
        return s;
      }
      if (value.get("processId") instanceof String s) {
        return s;
      }
    }
    return null;
  }

  private static String abbreviate(String s) {
    if (s == null) {
      return "<no body>";
    }
    return s.length() > 300 ? s.substring(0, 300) + "..." : s;
  }

  private static String stringArg(Map<String, Object> args, String key, String def) {
    final Object v = args.get(key);
    return v == null || v.toString().isBlank() ? def : v.toString().trim();
  }

  private static int intArg(Map<String, Object> args, String key, int def) {
    final Object v = args.get(key);
    if (v == null || v.toString().isBlank()) {
      return def;
    }
    if (v instanceof Number n) {
      return n.intValue();
    }
    try {
      return Integer.parseInt(v.toString().trim());
    } catch (NumberFormatException e) {
      throw new IllegalArgumentException("Exporter arg '" + key + "' must be an integer: " + v, e);
    }
  }

  /** Accepts "a,b", a YAML list, or Spring's index map {"0":"a","1":"b"}. */
  static Set<String> listArg(Object v) {
    final Set<String> out = new LinkedHashSet<>();
    final Collection<?> items;
    if (v == null) {
      return out;
    } else if (v instanceof Collection<?> c) {
      items = c;
    } else if (v instanceof Map<?, ?> m) {
      items = m.values();
    } else {
      items = Arrays.asList(v.toString().split(","));
    }
    for (Object o : items) {
      if (o != null && !o.toString().isBlank()) {
        out.add(o.toString().trim());
      }
    }
    return out;
  }
}
