package com.mindmirror.dataservice;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class DataServiceApplicationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void contextLoads() {
	}

	@Test
	void dataEndpointsReplaceReadAndMigrateAccountData() throws Exception {
		String token = testToken();
		String authorization = "Bearer " + token;

		mockMvc.perform(put("/data")
					.header("Authorization", authorization)
					.contentType(MediaType.APPLICATION_JSON)
					.content("{\"skills\":[{\"name\":\"SQL\"}],\"waterGoal\":8}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.waterGoal").value(8));

		mockMvc.perform(get("/data").header("Authorization", authorization))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.skills[0].name").value("SQL"));

		mockMvc.perform(post("/data/migrate")
					.header("Authorization", authorization)
					.contentType(MediaType.APPLICATION_JSON)
					.content("{\"guestData\":{\"affirmations\":[\"Keep going\"],\"waterGoal\":10}}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.saved").value(true))
				.andExpect(jsonPath("$.migratedKeys").isArray());
	}

	private String testToken() throws Exception {
		String payload = "00000000-0000-0000-0000-000000000001."
				+ Instant.now().plusSeconds(3600).getEpochSecond() + "."
				+ encode("smoke@example.com") + "." + encode("Smoke User");
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec("test-secret".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
		String signature = Base64.getUrlEncoder().withoutPadding()
				.encodeToString(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
		return payload + "." + signature;
	}

	private String encode(String value) {
		return Base64.getUrlEncoder().withoutPadding().encodeToString(value.getBytes(StandardCharsets.UTF_8));
	}

}
