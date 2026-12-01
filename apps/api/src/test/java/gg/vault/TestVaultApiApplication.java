package gg.vault;

import org.springframework.boot.SpringApplication;

public class TestVaultApiApplication {

	public static void main(String[] args) {
		SpringApplication.from(VaultApiApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
