package com.sejal.e_commerce;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.TimeZone;

@SpringBootApplication
public class ECommerceApplication {

	public static void main(String[] args) {

		// Order and review times are stored without a time zone, and the
		// website reads them as Indian time. Cloud servers run on UTC, which
		// would make every new order look 5.5 hours old (and hide the
		// 30-minute "Cancel order" button), so the zone is fixed here.
		TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));

		SpringApplication.run(ECommerceApplication.class, args);
	}

}
