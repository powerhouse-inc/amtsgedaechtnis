package inc.powerhouse.amtsgedaechtnis.exporter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import io.camunda.zeebe.exporter.api.ExporterException;
import io.camunda.zeebe.exporter.api.context.Context.RecordFilter;
import io.camunda.zeebe.exporter.test.ExporterTestConfiguration;
import io.camunda.zeebe.exporter.test.ExporterTestContext;
import io.camunda.zeebe.exporter.test.ExporterTestController;
import io.camunda.zeebe.protocol.record.Record;
import io.camunda.zeebe.protocol.record.RecordType;
import io.camunda.zeebe.protocol.record.ValueType;
import java.io.IOException;
import java.lang.reflect.Proxy;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PowerhouseExporterTest {

  private static final String OK =
      "{\"data\":{\"ingestZeebeRecords\":{\"accepted\":1,\"lastPosition\":\"1\"}}}";
  private static final Duration TICK = Duration.ofMillis(300);

  private HttpServer server;
  private final AtomicInteger status = new AtomicInteger(200);
  private final AtomicReference<String> responseBody = new AtomicReference<>(OK);
  /** records received by the sink, one list per request */
  private final List<List<?>> requests = new CopyOnWriteArrayList<>();

  private final ExporterTestController controller = new ExporterTestController();
  private PowerhouseExporter exporter;
  private ExporterTestContext context;

  @BeforeEach
  void startSink() throws IOException {
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.createContext(
        "/graphql/amtsgedaechtnis-api",
        exchange -> {
          final String body =
              new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
          final Map<?, ?> req = (Map<?, ?>) Json.parse(body);
          requests.add((List<?>) ((Map<?, ?>) req.get("variables")).get("records"));
          final byte[] out = responseBody.get().getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().add("content-type", "application/json");
          exchange.sendResponseHeaders(status.get(), out.length);
          exchange.getResponseBody().write(out);
          exchange.close();
        });
    server.start();
  }

  @AfterEach
  void stopSink() {
    server.stop(0);
  }

  private void openExporter(Map<String, Object> extraArgs) {
    final Map<String, Object> args = new HashMap<>();
    args.put(
        "url",
        "http://127.0.0.1:" + server.getAddress().getPort() + "/graphql/amtsgedaechtnis-api");
    args.put("batchSize", "3");
    args.put("flushIntervalMs", String.valueOf(TICK.toMillis()));
    args.putAll(extraArgs);
    context =
        new ExporterTestContext()
            .setConfiguration(new ExporterTestConfiguration<>("amtsgedaechtnis", args, a -> null));
    exporter = new PowerhouseExporter();
    exporter.configure(context);
    exporter.open(controller);
  }

  private static Record<?> record(long position, String bpmnProcessId) {
    final String json =
        "{\"position\":"
            + position
            + ",\"valueType\":\"PROCESS_INSTANCE\",\"intent\":\"ELEMENT_ACTIVATED\","
            + "\"value\":{\"bpmnProcessId\":\""
            + bpmnProcessId
            + "\",\"note\":\"quote \\\" and\\nnewline\"}}";
    return (Record<?>)
        Proxy.newProxyInstance(
            PowerhouseExporterTest.class.getClassLoader(),
            new Class<?>[] {Record.class},
            (proxy, method, methodArgs) ->
                switch (method.getName()) {
                  case "getPosition" -> position;
                  case "toJson", "toString" -> json;
                  case "getRecordType" -> RecordType.EVENT;
                  case "getValueType" -> ValueType.PROCESS_INSTANCE;
                  case "hashCode" -> System.identityHashCode(proxy);
                  case "equals" -> proxy == methodArgs[0];
                  default -> throw new UnsupportedOperationException(method.getName());
                });
  }

  private static Record<?> record(long position) {
    return record(position, "demo");
  }

  @Test
  void filterAcceptsOnlyEventsOfRelevantValueTypes() {
    openExporter(Map.of());
    final RecordFilter filter = context.getRecordFilter();
    assertTrue(filter.acceptType(RecordType.EVENT));
    assertFalse(filter.acceptType(RecordType.COMMAND));
    assertFalse(filter.acceptType(RecordType.COMMAND_REJECTION));
    for (ValueType t :
        List.of(
            ValueType.PROCESS_INSTANCE,
            ValueType.PROCESS_INSTANCE_CREATION,
            ValueType.USER_TASK,
            ValueType.VARIABLE,
            ValueType.DECISION_EVALUATION,
            ValueType.PROCESS,
            ValueType.INCIDENT,
            ValueType.JOB,
            ValueType.HISTORY_DELETION,
            ValueType.BATCH_OPERATION_CREATION)) {
      assertTrue(filter.acceptValue(t), t.name());
    }
    assertFalse(filter.acceptValue(ValueType.DEPLOYMENT));
    assertFalse(filter.acceptValue(ValueType.MESSAGE));
    assertFalse(filter.acceptValue(ValueType.USAGE_METRIC));
  }

  @Test
  void flushesWhenBatchIsFullAndAcksLastPosition() {
    openExporter(Map.of());
    final Record<?> r1 = record(10);
    final Record<?> r2 = record(11);
    final Record<?> r3 = record(12);

    exporter.export(r1);
    exporter.export(r2);
    assertTrue(requests.isEmpty());
    assertEquals(-1, controller.getPosition());

    exporter.export(r3);

    assertEquals(1, requests.size());
    assertEquals(List.of(r1.toJson(), r2.toJson(), r3.toJson()), requests.get(0));
    assertEquals(12, controller.getPosition());
    assertEquals(0, exporter.bufferedRecords());
  }

  @Test
  void flushesPartialBatchOnTimer() {
    openExporter(Map.of());
    exporter.export(record(5));
    assertTrue(requests.isEmpty());

    controller.runScheduledTasks(TICK);

    assertEquals(1, requests.size());
    assertEquals(5, controller.getPosition());
    // task was rescheduled
    exporter.export(record(6));
    controller.runScheduledTasks(TICK);
    assertEquals(2, requests.size());
    assertEquals(6, controller.getPosition());
  }

  @Test
  void http500KeepsBufferAndRetriesLater() {
    openExporter(Map.of());
    status.set(500);
    exporter.export(record(1));
    exporter.export(record(2));

    controller.runScheduledTasks(TICK);
    assertEquals(1, requests.size());
    assertEquals(-1, controller.getPosition());
    assertEquals(2, exporter.bufferedRecords());

    controller.runScheduledTasks(TICK);
    assertEquals(-1, controller.getPosition());

    status.set(200);
    controller.runScheduledTasks(TICK);
    assertEquals(2, controller.getPosition());
    assertEquals(0, exporter.bufferedRecords());
    // the retried request carried the same records again
    assertEquals(requests.get(0), requests.get(requests.size() - 1));
  }

  @Test
  void graphqlErrorsInBodyAreAFailure() {
    openExporter(Map.of());
    responseBody.set("{\"errors\":[{\"message\":\"boom\"}],\"data\":null}");
    exporter.export(record(1));
    controller.runScheduledTasks(TICK);
    assertEquals(-1, controller.getPosition());
    assertEquals(1, exporter.bufferedRecords());

    responseBody.set("{\"data\":{\"ingestZeebeRecords\":null}}");
    controller.runScheduledTasks(TICK);
    assertEquals(-1, controller.getPosition());

    responseBody.set(OK);
    controller.runScheduledTasks(TICK);
    assertEquals(1, controller.getPosition());
  }

  @Test
  void unreachableReceiverIsAFailure() {
    openExporter(Map.of("url", "http://127.0.0.1:1/graphql/amtsgedaechtnis-api"));
    exporter.export(record(1));
    controller.runScheduledTasks(TICK);
    assertEquals(-1, controller.getPosition());
    assertEquals(1, exporter.bufferedRecords());
  }

  @Test
  void throwsWhenBufferIsFullSoZeebeRetries() {
    openExporter(Map.of("batchSize", "2", "maxBufferSize", "4"));
    status.set(500);
    exporter.export(record(1));
    exporter.export(record(2));
    exporter.export(record(3));
    exporter.export(record(4));
    assertEquals(4, exporter.bufferedRecords());

    final Record<?> r5 = record(5);
    assertThrows(ExporterException.class, () -> exporter.export(r5));
    assertEquals(4, exporter.bufferedRecords());
    assertEquals(-1, controller.getPosition());

    // receiver recovers: Zeebe re-delivers r5, which now goes through
    status.set(200);
    exporter.export(r5);
    controller.runScheduledTasks(TICK);
    assertEquals(5, controller.getPosition());
    assertEquals(0, exporter.bufferedRecords());
    final List<Object> all = requests.stream().skip(1).flatMap(List::stream).map(o -> (Object) o)
        .distinct().toList();
    assertEquals(5, all.size());
  }

  @Test
  void droppedRecordsAreStillAcknowledged() {
    openExporter(Map.of("bpmnProcessIds", "demo, other"));

    // nothing pending: dropped record is acked immediately
    exporter.export(record(1, "foreign"));
    assertEquals(1, controller.getPosition());
    assertTrue(requests.isEmpty());

    // pending record before a dropped one: ack only after the flush, then cover the dropped one
    exporter.export(record(2, "demo"));
    exporter.export(record(3, "foreign"));
    assertEquals(1, controller.getPosition());
    controller.runScheduledTasks(TICK);
    assertEquals(List.of(record(2, "demo").toJson()), requests.get(0));
    assertEquals(3, controller.getPosition());

    exporter.export(record(4, "other"));
    controller.runScheduledTasks(TICK);
    assertEquals(4, controller.getPosition());
  }

  @Test
  void closeFlushesRemainingRecords() {
    openExporter(Map.of());
    exporter.export(record(7));
    exporter.close();
    assertEquals(1, requests.size());
    assertEquals(7, controller.getPosition());
  }
}
