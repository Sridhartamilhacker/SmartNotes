package sri.local.smart_notes.utils;

import org.springframework.stereotype.Component;
import sri.local.smart_notes.model.Block;

import java.util.Map;
import java.util.Objects;

@Component
public class MarkdownFormatter {

    public String formatMarkdown(Block block, int listIndex){
        String safeContent = block.getContent() == null ? "" : block.getContent();
        Map<String, Object> safeProps = block.getProperties() == null ? Map.of() : block.getProperties();
        return switch (block.getType()) {
            case TEXT -> safeContent;
            case H1 -> "# " + safeContent;
            case H2 -> "## " + safeContent;
            case H3 -> "### " + safeContent;
            case H4 -> "#### " + safeContent;
            case H5 -> "##### " + safeContent;
            case H6 -> "###### " + safeContent;
            case BULLETED_LIST -> "- " + safeContent + "\n";
            case NUMBERED_LIST -> listIndex + ". " + safeContent + "\n";
            case TODO -> (Boolean.TRUE.equals(safeProps.getOrDefault("checked",false)) ? "- [x] " : "- [ ] ") + safeContent;
            case QUOTE -> "> " + safeContent.replace("\n","\n> ");
            case CODE -> safeContent.stripLeading().startsWith("```") ? safeContent : codeBuilder(safeContent,safeProps);
            case TABLE -> safeContent;
            case DIVIDER -> "---";
            case IMAGE -> String.format("![%s](%s)", Objects.toString(safeProps.get("alt"),""),safeContent);
            case CALLOUT -> callOutBuilder(safeContent,safeProps);
        };
    }
    private String callOutBuilder(String content, Map<String, Object> props){
        String title = Objects.toString(props.get("title"),"");
        content = content.replace("\n","\n> ");
        if(title.isBlank()){
            return String.format("> %s",content);
        }
        else{
            return String.format("> **%s**\n> %s",title,content);
        }
    }
    private String codeBuilder(String content, Map<String,Object> props){
        String lang = Objects.toString(props.get("language"),"");
        return String.format("```%s\n%s\n```",lang,content);

    }
}
