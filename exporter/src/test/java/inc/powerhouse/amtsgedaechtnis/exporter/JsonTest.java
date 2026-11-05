package inc.powerhouse.amtsgedaechtnis.exporter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class JsonTest {

  @Test
  void escapesSpecialCharacters() {
    assertEquals("\"plain\"", Json.quote("plain"));
    assertEquals("\"a\\\"b\"", Json.quote("a\"b"));
    assertEquals("\"back\\\\slash\"", Json.quote("back\\slash"));
    assertEquals("\"l1\\nl2\\r\\t\"", Json.quote("l1\nl2\r\t"));
    assertEquals("\"\\b\\f\"", Json.quote("\b\f"));
    assertEquals("\"\\u0000\\u001f\"", Json.quote("\u0000\u001f"));
    assertEquals("\"\\u2028\\u2029\"", Json.quote("\u2028\u2029"));
    assertEquals("\"Umlaut äöü € 😀 /\"", Json.quote("Umlaut äöü € 😀 /"));
  }

  @Test
  void quotedStringsRoundTrip() {
    final String nasty =
        "{\"key\":\"value with \\\"quotes\\\"\",\"n\":\"line\\nbreak\"}\n\t\u0001 ä 😀 \u2028";
    assertEquals(nasty, Json.parse(Json.quote(nasty)));
  }

  @Test
  void parsesNestedDocuments() {
    final Object v =
        Json.parse(
            " {\"data\":{\"x\":{\"accepted\":2,\"lastPosition\":\"17\"}},\"l\":[1,2.5,-3e2,true,"
                + "false,null,\"\\u00e4\"]} ");
    final Map<?, ?> top = (Map<?, ?>) v;
    final Map<?, ?> x = (Map<?, ?>) ((Map<?, ?>) top.get("data")).get("x");
    assertEquals(2L, x.get("accepted"));
    assertEquals("17", x.get("lastPosition"));
    assertEquals(List.of(1L, 2.5, -300.0, true, false, "ä"), withoutNull((List<?>) top.get("l")));
    assertNull(((List<?>) top.get("l")).get(5));
  }

  @Test
  void rejectsMalformedJson() {
    assertThrows(IllegalArgumentException.class, () -> Json.parse("{\"a\":1"));
    assertThrows(IllegalArgumentException.class, () -> Json.parse("{\"a\":1} x"));
    assertThrows(IllegalArgumentException.class, () -> Json.parse("<html>"));
    assertThrows(IllegalArgumentException.class, () -> Json.parse(""));
  }

  @Test
  void requestBodyMatchesWireContract() {
    final String r1 = "{\"position\":1,\"value\":{\"s\":\"a\\\"b\"}}";
    final String r2 = "{\"position\":2}";
    final String body = PowerhouseExporter.requestBody(List.of(r1, r2));

    final Map<?, ?> parsed = (Map<?, ?>) Json.parse(body);
    assertEquals(PowerhouseExporter.MUTATION, parsed.get("query"));
    assertEquals(
        List.of(r1, r2), ((Map<?, ?>) parsed.get("variables")).get("records"));
  }

  @Test
  void checkResponse() {
    final String ok = "{\"data\":{\"ingestZeebeRecords\":{\"accepted\":1,\"lastPosition\":\"5\"}}}";
    assertNull(PowerhouseExporter.checkResponse(200, ok));
    assertNull(PowerhouseExporter.checkResponse(200, "  " + ok + "\n"));
    assertNotNullFailure(500, ok);
    assertNotNullFailure(200, "{\"errors\":[{\"message\":\"boom\"}],\"data\":null}");
    assertNotNullFailure(
        200, "{\"errors\":[],\"data\":{\"ingestZeebeRecords\":{\"accepted\":1}}}");
    assertNotNullFailure(200, "{\"data\":{\"ingestZeebeRecords\":null}}");
    assertNotNullFailure(200, "{\"data\":null}");
    assertNotNullFailure(200, "not json");
    assertNotNullFailure(200, "[]");
    assertNotNullFailure(200, "");
  }

  @Test
  void extractsProcessId() {
    assertEquals(
        "p1", PowerhouseExporter.processIdOf("{\"value\":{\"bpmnProcessId\":\"p1\",\"x\":1}}"));
    assertEquals("p2", PowerhouseExporter.processIdOf("{\"value\":{\"processId\":\"p2\"}}"));
    assertNull(PowerhouseExporter.processIdOf("{\"value\":{\"name\":\"x\"}}"));
    assertNull(PowerhouseExporter.processIdOf("garbage"));
  }

  @Test
  void parsesListArgs() {
    assertEquals(List.of("a", "b"), List.copyOf(PowerhouseExporter.listArg(" a, b ,,")));
    assertEquals(List.of("a", "b"), List.copyOf(PowerhouseExporter.listArg(List.of("a", "b"))));
    final Map<String, Object> indexed = new java.util.LinkedHashMap<>();
    indexed.put("0", "a");
    indexed.put("1", "b");
    assertEquals(List.of("a", "b"), List.copyOf(PowerhouseExporter.listArg(indexed)));
    assertEquals(List.of(), List.copyOf(PowerhouseExporter.listArg("")));
    assertEquals(List.of(), List.copyOf(PowerhouseExporter.listArg(null)));
  }

  private static void assertNotNullFailure(int status, String body) {
    if (PowerhouseExporter.checkResponse(status, body) == null) {
      throw new AssertionError("expected failure for " + status + " " + body);
    }
  }

  private static List<?> withoutNull(List<?> l) {
    return l.stream().filter(java.util.Objects::nonNull).toList();
  }
}
