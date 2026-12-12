package com.eventbooking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpHeaders.AUTHORIZATION;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.eventbooking.support.IntegrationTest;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class EventSearchTest extends IntegrationTest {

    private String user;

    @BeforeEach
    void seedCatalogue() throws Exception {
        String admin = adminToken();
        createEvent(admin, Map.of("code", "ROCK", "name", "Rock Night", "venue", "Delhi Arena",
                "category", "concert", "startsAt", "2030-02-01T18:00:00Z", "ticketPrice", "1500"));
        createEvent(admin, Map.of("code", "JAZZ", "name", "Jazz Evening", "venue", "Mumbai Hall",
                "category", "concert", "startsAt", "2030-03-10T18:00:00Z", "ticketPrice", "800"));
        createEvent(admin, Map.of("code", "PYCON", "name", "PyCon India", "venue", "Delhi Convention Centre",
                "category", "conference", "startsAt", "2030-04-05T09:00:00Z", "ticketPrice", "3000"));
        createEvent(admin, Map.of("code", "IPL", "name", "IPL Final", "venue", "Wankhede Stadium, Mumbai",
                "category", "sports", "startsAt", "2030-05-20T14:00:00Z", "ticketPrice", "2500"));
        user = registerUser("user@example.com");
    }

    private List<String> search(String token, Map<String, String> params) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/events/search");
        params.forEach(request::param);
        if (token != null) {
            request.header(AUTHORIZATION, "Bearer " + token);
        }
        String body = mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        List<String> codes = new ArrayList<>();
        for (JsonNode event : json.readTree(body)) {
            codes.add(event.get("code").asText());
        }
        return codes;
    }

    private List<String> search(Map<String, String> params) throws Exception {
        return search(user, params);
    }

    @Test
    void requiresAuthentication() throws Exception {
        mvc.perform(get("/api/events/search")).andExpect(status().isUnauthorized());
    }

    @Test
    void withoutFiltersReturnsAllUpcomingEvents() throws Exception {
        assertThat(search(Map.of())).containsExactly("ROCK", "JAZZ", "PYCON", "IPL");
    }

    @Test
    void byNameIsPartialAndCaseInsensitive() throws Exception {
        assertThat(search(Map.of("name", "rOcK"))).containsExactly("ROCK");
    }

    @Test
    void byVenueIsPartialAndCaseInsensitive() throws Exception {
        assertThat(search(Map.of("venue", "mumbai"))).containsExactly("JAZZ", "IPL");
    }

    @Test
    void byCategory() throws Exception {
        assertThat(search(Map.of("category", "concert"))).containsExactly("ROCK", "JAZZ");
    }

    @Test
    void byDateRangeIncludesBothBoundaryDays() throws Exception {
        assertThat(search(Map.of("dateFrom", "2030-03-10", "dateTo", "2030-04-05")))
                .containsExactly("JAZZ", "PYCON");
    }

    @Test
    void byPriceRangeIsInclusive() throws Exception {
        assertThat(search(Map.of("minPrice", "800", "maxPrice", "1500"))).containsExactly("ROCK", "JAZZ");
    }

    @Test
    void combinesFiltersWithAnd() throws Exception {
        assertThat(search(Map.of("venue", "delhi", "category", "conference"))).containsExactly("PYCON");
    }

    @Test
    void excludesEventsThatAlreadyStarted() throws Exception {
        clock.advance(Duration.ofDays(30)); // 2030-02-14: ROCK has happened
        String freshToken = loginUser("user@example.com");

        assertThat(search(freshToken, Map.of("category", "concert"))).containsExactly("JAZZ");
    }

    @Test
    void treatsLikeWildcardsLiterally() throws Exception {
        assertThat(search(Map.of("name", "%"))).isEmpty();
        assertThat(search(Map.of("name", "_"))).isEmpty();
    }

    static Stream<Arguments> invalidFilters() {
        return Stream.of(
                Arguments.of(Map.of("minPrice", "2000", "maxPrice", "100")),
                Arguments.of(Map.of("dateFrom", "2030-05-01", "dateTo", "2030-01-01")),
                Arguments.of(Map.of("category", "opera-on-ice")),
                Arguments.of(Map.of("minPrice", "-1")),
                Arguments.of(Map.of("dateFrom", "01/02/2030")));
    }

    @ParameterizedTest
    @MethodSource("invalidFilters")
    void rejectsInvalidFilters(Map<String, String> params) throws Exception {
        MockHttpServletRequestBuilder request = get("/api/events/search").header(AUTHORIZATION, "Bearer " + user);
        params.forEach(request::param);

        mvc.perform(request)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"));
    }
}
