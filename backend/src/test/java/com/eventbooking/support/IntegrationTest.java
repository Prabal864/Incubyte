package com.eventbooking.support;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.eventbooking.repository.BookingRepository;
import com.eventbooking.repository.EventRepository;
import com.eventbooking.repository.UserRepository;
import com.eventbooking.service.AdminBootstrap;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/**
 * Base class for full-stack API tests: real Spring context, real security filter chain and a real
 * on-disk H2 database. State is wiped before each test and time is reset to a fixed instant.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestClockConfig.class)
public abstract class IntegrationTest {

    public static final String PASSWORD = "Str0ng!Pass";
    public static final String ADMIN_EMAIL = "admin@example.com";
    public static final String ADMIN_PASSWORD = "Admin@12345";

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected MutableClock clock;
    @Autowired private UserRepository userRepository;
    @Autowired private EventRepository eventRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private AdminBootstrap adminBootstrap;

    @BeforeEach
    protected void resetState() {
        clock.reset();
        bookingRepository.deleteAll();
        eventRepository.deleteAll();
        userRepository.deleteAll();
        adminBootstrap.ensureAdmin();
    }

    // ---------- HTTP helpers ----------

    protected ResultActions call(HttpMethod method, String url, Object body, String token) throws Exception {
        MockHttpServletRequestBuilder request = MockMvcRequestBuilders.request(method, url);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return mvc.perform(request);
    }

    protected static String read(ResultActions result, String jsonPath) throws Exception {
        String body = result.andReturn().getResponse().getContentAsString();
        Object value = JsonPath.read(body, jsonPath);
        return String.valueOf(value);
    }

    // ---------- Auth helpers ----------

    protected static Map<String, Object> registration(String email, String name) {
        return Map.of("email", email, "password", PASSWORD, "name", name);
    }

    /** Registers a regular user and returns their access token. */
    protected String registerUser(String email) throws Exception {
        return read(call(HttpMethod.POST, "/api/auth/register", registration(email, "Test User"), null), "$.accessToken");
    }

    /** Logs an existing user in (e.g. after the clock moved past the previous token's expiry). */
    protected String login(String email, String password) throws Exception {
        return read(call(HttpMethod.POST, "/api/auth/login", Map.of("email", email, "password", password), null), "$.accessToken");
    }

    protected String loginUser(String email) throws Exception {
        return login(email, PASSWORD);
    }

    protected String adminToken() throws Exception {
        return login(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    // ---------- Event helpers ----------

    /** A valid event creation payload (starts well after the test clock), with optional overrides. */
    protected static Map<String, Object> eventPayload(Map<String, Object> overrides) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("code", "ROCK-2030");
        payload.put("name", "Rock Night");
        payload.put("venue", "Jawaharlal Nehru Stadium, Delhi");
        payload.put("category", "concert");
        payload.put("startsAt", "2030-03-01T19:30:00+05:30");
        payload.put("ticketPrice", "1499.50");
        payload.put("seatsAvailable", 100);
        payload.putAll(overrides);
        return payload;
    }

    protected JsonNode createEvent(String adminToken, Map<String, Object> overrides) throws Exception {
        ResultActions result = call(HttpMethod.POST, "/api/events", eventPayload(overrides), adminToken);
        String body = result.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(body);
    }

    protected long createEventId(String adminToken, Map<String, Object> overrides) throws Exception {
        return createEvent(adminToken, overrides).get("id").asLong();
    }

    // ---------- Booking helpers ----------

    protected ResultActions bookTickets(String token, long eventId, Object tickets) throws Exception {
        return call(HttpMethod.POST, "/api/events/" + eventId + "/book", Map.of("tickets", tickets), token);
    }

    /** Current seat count for an event, read with a freshly issued admin token. */
    protected int seatsAvailable(long eventId) throws Exception {
        return Integer.parseInt(read(call(HttpMethod.GET, "/api/events/" + eventId, null, adminToken()), "$.seatsAvailable"));
    }
}
