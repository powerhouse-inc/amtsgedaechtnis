package inc.powerhouse.amtsgedaechtnis.exporter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Real record.toJson() output captured from Camunda 8.10.8 (see samples/). */
class SampleRecordsTest {

  @ParameterizedTest
  @ValueSource(
      strings = {
        "user-task-completed.json",
        "variable-created.json",
        "process-instance-element-completed-process.json",
        "decision-evaluation-evaluated.json",
        "history-deletion-deleted.json"
      })
  void samplesSurviveTheWireFormat(String name) throws IOException {
    final String json = read("/samples/" + name).strip();
    final Map<?, ?> rec = (Map<?, ?>) Json.parse(json);
    assertEquals("EVENT", rec.get("recordType"));
    assertNotNull(rec.get("position"));
    assertEquals("antrag-pruefung", PowerhouseExporter.processIdOf(json));

    final Map<?, ?> body = (Map<?, ?>) Json.parse(PowerhouseExporter.requestBody(List.of(json)));
    assertEquals(List.of(json), ((Map<?, ?>) body.get("variables")).get("records"));
  }

  private static String read(String path) throws IOException {
    try (InputStream in = SampleRecordsTest.class.getResourceAsStream(path)) {
      return new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
  }
}
