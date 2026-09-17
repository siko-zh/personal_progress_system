package com.sikich.pps;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import com.sikich.pps.support.AbstractIntegrationTest;

class DatabaseConnectionTest extends AbstractIntegrationTest {

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void connectsToPostgres() {
		Integer result = jdbcTemplate.queryForObject("select 1", Integer.class);

		assertEquals(1, result);
	}
}
