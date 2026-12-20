package sri.local.smart_notes.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import sri.local.smart_notes.model.Block;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;

import java.util.List;

@Component
@Profile("!test")
@RequiredArgsConstructor
public class DataLoader implements CommandLineRunner {

    private final PageRepository pageRepository;
    private final BlockRepository blockRepository;

    @Override
    public void run(String... args) {
        if (pageRepository.count() > 0) {
            return; // Already seeded
        }

        // 1. Root pages
        Page welcome = new Page();
        welcome.setTitle("Welcome to SmartNotes");
        welcome.setDescription("Getting started guide for your workspace.");
        welcome.setSortOrder(1000);
        welcome = pageRepository.save(welcome);

        Page projects = new Page();
        projects.setTitle("Projects");
        projects.setDescription("Active engineering notes.");
        projects.setSortOrder(2000);
        projects = pageRepository.save(projects);

        // 2. Nested child page under "Projects"
        Page smartNotesSpec = new Page();
        smartNotesSpec.setParentId(projects.getId());
        smartNotesSpec.setTitle("SmartNotes Architecture");
        smartNotesSpec.setDescription("Database schema and API notes.");
        smartNotesSpec.setSortOrder(1000);
        smartNotesSpec = pageRepository.save(smartNotesSpec);

        // 3. Blocks for "Welcome to SmartNotes"
        Block b1 = new Block();
        b1.setPageId(welcome.getId());
        b1.setType(BlockType.H1);
        b1.setContent("Welcome to SmartNotes");
        b1.setSortOrder(1000);

        Block b2 = new Block();
        b2.setPageId(welcome.getId());
        b2.setType(BlockType.TEXT);
        b2.setContent("This is a block-based workspace with nested pages.");
        b2.setSortOrder(2000);

        Block b3 = new Block();
        b3.setPageId(welcome.getId());
        b3.setType(BlockType.CODE);
        b3.setContent("System.out.println(\"Hello SmartNotes\");");
        b3.setSortOrder(3000);

        // 4. Blocks for nested page "SmartNotes Architecture"
        Block b4 = new Block();
        b4.setPageId(smartNotesSpec.getId());
        b4.setType(BlockType.H2);
        b4.setContent("Tech Stack");
        b4.setSortOrder(1000);

        Block b5 = new Block();
        b5.setPageId(smartNotesSpec.getId());
        b5.setType(BlockType.TEXT);
        b5.setContent("Java 27, Spring Boot, MariaDB 12.3, and Svelte 5.");
        b5.setSortOrder(2000);

        blockRepository.saveAll(List.of(b1, b2, b3, b4, b5));
    }
}