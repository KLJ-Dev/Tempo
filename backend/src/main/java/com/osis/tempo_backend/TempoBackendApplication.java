package com.osis.tempo_backend;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootApplication
public class TempoBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(TempoBackendApplication.class, args);
	}

	@Bean
	CommandLineRunner testConnection(JdbcTemplate jdbcTemplate) {
		return args -> {
			String database = jdbcTemplate.queryForObject(
					"SELECT current_database()",
					String.class
			);

			System.out.println("DB Connect Success : " + database);
		};
	}
}
