package sri.local.smart_notes;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;

import java.util.List;

@SpringBootApplication
public class SmartNotesApplication {

	static void main(String[] args) {
		SpringApplication.run(SmartNotesApplication.class, args);
	}


}
