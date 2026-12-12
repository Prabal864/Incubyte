package com.eventbooking;

import static org.assertj.core.api.Assertions.assertThat;

import com.eventbooking.support.IntegrationTest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

/** Proves seats are never oversold when many users book the same event at the same moment. */
class BookingConcurrencyTest extends IntegrationTest {

    private static final int SEATS = 5;
    private static final int CONTENDERS = 12;

    @Test
    void neverSellsMoreSeatsThanExist() throws Exception {
        long eventId = createEventId(adminToken(), Map.of("code", "RACE", "seatsAvailable", SEATS));
        List<String> tokens = new ArrayList<>();
        for (int i = 0; i < CONTENDERS; i++) {
            tokens.add(registerUser("racer" + i + "@example.com"));
        }

        ExecutorService pool = Executors.newFixedThreadPool(CONTENDERS);
        CountDownLatch startGun = new CountDownLatch(1);
        List<Future<Integer>> outcomes = new ArrayList<>();
        for (String token : tokens) {
            Callable<Integer> attempt = () -> {
                startGun.await();
                return bookTickets(token, eventId, 1).andReturn().getResponse().getStatus();
            };
            outcomes.add(pool.submit(attempt));
        }
        startGun.countDown();

        int created = 0;
        int rejected = 0;
        for (Future<Integer> outcome : outcomes) {
            int status = outcome.get(60, TimeUnit.SECONDS);
            if (status == 201) {
                created++;
            } else if (status == 409) {
                rejected++;
            }
        }
        pool.shutdown();

        assertThat(created).isEqualTo(SEATS);
        assertThat(rejected).isEqualTo(CONTENDERS - SEATS);
        assertThat(seatsAvailable(eventId)).isZero();
    }
}
