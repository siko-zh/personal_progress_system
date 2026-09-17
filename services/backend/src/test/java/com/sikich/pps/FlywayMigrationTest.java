package com.sikich.pps;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import com.sikich.pps.support.AbstractIntegrationTest;

class FlywayMigrationTest extends AbstractIntegrationTest {

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private Flyway flyway;

	@Test
	void usersTableExists() {
		Integer count = jdbcTemplate.queryForObject("""
				select count(*)
				from information_schema.tables
				where table_schema = 'public' and table_name = 'users'
				""", Integer.class);

		assertEquals(1, count);
	}

	@Test
	void appliedMigrationsValidate() {
		flyway.validate();
	}
}
