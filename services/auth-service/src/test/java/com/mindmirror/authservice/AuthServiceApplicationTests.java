package com.mindmirror.authservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthServiceApplicationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void contextLoads() {
	}

	@Test
	void registrationAndLoginReturnTheFrontendContract() throws Exception {
		mockMvc.perform(post("/auth/register")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"displayName":"Smoke User","email":"smoke@example.com","password":"password123"}
							"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.token").isNotEmpty())
				.andExpect(jsonPath("$.user.email").value("smoke@example.com"))
				.andExpect(jsonPath("$.user.displayName").value("Smoke User"));

		mockMvc.perform(post("/auth/login")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"email":"smoke@example.com","password":"password123"}
							"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.token").isNotEmpty())
				.andExpect(jsonPath("$.user.email").value("smoke@example.com"));
	}

}
