package sri.local.smart_notes.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.ExportResponse;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;
import sri.local.smart_notes.utils.MarkdownFormatter;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ImportExportService {
    private final PageRepository pageRepo;
    private final BlockRepository blockRepo;
    private final MarkdownFormatter formatter;
    private static final Pattern UNSAFE_CHARS = Pattern.compile("[^\\p{L}\\p{N}\\s_-]");

    public ExportResponse export(Long userId, Long pageId){
        validateUser(userId);
        StringBuilder markDown = new StringBuilder();
        var page = pageRepo.findByIdAndUserIdAndIsDeletedFalse(pageId,userId).orElseThrow(() ->
                new PageNotFoundException("The Page With ID: " + pageId + " not found."));
        String fileName = buildFileName(page.getTitle());
        formatPage(page,markDown);
        var blocks = blockRepo.findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(pageId);
        if(blocks.isEmpty()) return new ExportResponse(fileName,markDown.toString().getBytes(StandardCharsets.UTF_8)) ;
        int listIndex = 0;
        for(var block : blocks){
            if(block.getType() == BlockType.NUMBERED_LIST){
                listIndex++;
            }
            else{
                listIndex = 0;
            }
            markDown.append(formatter.formatMarkdown(block,listIndex)).append("\n\n");
        }
        return new ExportResponse(fileName,markDown.toString().getBytes(StandardCharsets.UTF_8));
    }
    private String buildFileName(String name){
       String cleaned = name == null ? "" : UNSAFE_CHARS.matcher(name).replaceAll("").trim();
       if(cleaned.isBlank()){
           return "notes-" + UUID.randomUUID().toString().substring(0, 8) + ".md";
       }
       return cleaned + ".md";
    }
    private void formatPage(Page page,StringBuilder markDown){
        if(page.getTitle() != null && !page.getTitle().isBlank()){
            markDown.append("# ").append(page.getTitle()).append("\n\n");
        }
        if(page.getDescription() != null && !page.getDescription().isBlank()){
            markDown.append(page.getDescription()).append("\n\n");
        }
        markDown.append("---\n\n");
    }
    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The User with ID :" + userId + " not found.");
        }
    }
}
