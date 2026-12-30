package sri.local.smart_notes.validation;

import jakarta.validation.constraints.NotNull;
import org.springframework.stereotype.Component;
import org.springframework.validation.annotation.Validated;
import sri.local.smart_notes.exception.InvalidBlockPropertyException;
import sri.local.smart_notes.exception.InvalidPropertyValueException;
import sri.local.smart_notes.model.BlockType;

import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Component
public class BlockPropertiesValidation {
    private static final int MAX_TABLE_COLUMNS = 20;
    private static final int MAX_TABLE_ROWS = 20; // note: includes header row (1 header + 19 data rows)
    private static final int MIN_COL_WIDTH = 80;
    private static final int MAX_COL_WIDTH = 800;
    private static final int MIN_ROW_HEIGHT = 36;
    private static final int MAX_ROW_HEIGHT = 400;
    private static final Set<String> ALLOWED_TODO_PROPERTIES = Set.of("checked");
    private static final Set<String> ALLOWED_CODE_PROPERTIES = Set.of("language");
    private static final Set<String> ALLOWED_IMAGE_PROPERTIES = Set.of("alt");
    private static final Set<String> ALLOWED_CALLOUT_PROPERTIES = Set.of("title");
    private static final Set<String> ALLOWED_TABLE_PROPERTIES = Set.of("columnWidths", "rowHeights", "hasHeaderRow");
    private static final Pattern SEPARATOR_CELL_PATTERN = Pattern.compile("^:?-{3,}:?$");

    public void validate(@Validated @NotNull BlockType type, Map<String,Object> properties){
        if(properties == null || properties.isEmpty()) return;
        switch (type) {
            case H1,H2,H3,H4,H5,H6,TEXT,NUMBERED_LIST,BULLETED_LIST,QUOTE,DIVIDER
                    -> rejectAnyProperty(properties);
            case TODO -> validateTodo(properties);
            case CODE -> validateCode(properties);
            case IMAGE -> validateImage(properties);
            case CALLOUT -> validateCallout(properties);
            case TABLE -> validateTable(properties);
        }
    }
    public void validateTableContent(String content){
        if (content == null || content.isBlank()) return;
        List<String> lines = content.lines()
                .map(String::trim)
                .filter(line -> !line.isEmpty())
                .toList();
        if (lines.isEmpty()) return;
        int columnCount = countColumns(lines.get(0));
        if (columnCount > MAX_TABLE_COLUMNS) {
            throw new InvalidPropertyValueException(
                    "TABLE cannot have more than " + MAX_TABLE_COLUMNS + " columns (got " + columnCount + ")"
            );
        }
        // Visual rows = total non-blank lines minus the GFM separator line (`| --- | --- |`)
        boolean hasSeparator = lines.size() >= 2 && isSeparatorLine(lines.get(1));
        int visualRowCount = hasSeparator ? lines.size() - 1 : lines.size();
        if (visualRowCount > MAX_TABLE_ROWS) {
            throw new InvalidPropertyValueException(
                    "TABLE cannot have more than " + MAX_TABLE_ROWS + " rows (got " + visualRowCount + ")"
            );
        }
    }
    private int countColumns(String line) {
        String inner = stripOuterPipes(line.trim());
        int columns = 1;
        for (int i = 0; i < inner.length(); i++) {
            if (inner.charAt(i) == '|' && !isEscaped(inner, i)) {
                columns++;
            }
        }
        return columns;
    }
    private String stripOuterPipes(String trimmed) {
        int start = trimmed.startsWith("|") ? 1 : 0;
        int end = trimmed.length();
        if (end > start && trimmed.charAt(end - 1) == '|' && !isEscaped(trimmed, end - 1)) {
            end--;
        }
        return trimmed.substring(start, end);
    }
    // Odd number of backslashes before `index` => escaped (`\|` = escaped, `\\|` = unescaped)
    private boolean isEscaped(String text, int index) {
        int backslashes = 0;
        for (int i = index - 1; i >= 0 && text.charAt(i) == '\\'; i--) {
            backslashes++;
        }
        return backslashes % 2 == 1;
    }
    private boolean isSeparatorLine(String line) {
        if (!line.contains("|")) return false;
        String inner = stripOuterPipes(line.trim());
        String[] cells = inner.split("(?<!\\\\)\\|", -1);
        if (cells.length == 0) return false;
        for (String cell : cells) {
            if (!SEPARATOR_CELL_PATTERN.matcher(cell.trim()).matches()) {
                return false;
            }
        }
        return true;
    }
    private void rejectAnyProperty(Map<String, Object> properties){
        throw new InvalidBlockPropertyException("Invalid block property used :" +
                properties.keySet().stream().map(Objects::toString).collect(Collectors.joining(" ")));
    }
    private void validateTodo(Map<String, Object> properties){
        validatePropertyName(properties,ALLOWED_TODO_PROPERTIES);
        validateBoolean("checked",properties);

    }
    private void validateCode(Map<String, Object> properties){
        validatePropertyName(properties,ALLOWED_CODE_PROPERTIES);
        validateString(properties,"language",30);
    }
    private void validateImage(Map<String, Object> properties){
        validatePropertyName(properties,ALLOWED_IMAGE_PROPERTIES);
        validateString(properties,"alt",255);
    }
    private void validateCallout(Map<String, Object> properties){
        validatePropertyName(properties,ALLOWED_CALLOUT_PROPERTIES);
        validateString(properties,"title",50);
    }
    private void validateTable(Map<String, Object> properties){
        validatePropertyName(properties,ALLOWED_TABLE_PROPERTIES);
        validateDimensionList(properties,"columnWidths",MAX_TABLE_COLUMNS,MIN_COL_WIDTH,MAX_COL_WIDTH);
        validateDimensionList(properties,"rowHeights",MAX_TABLE_ROWS,MIN_ROW_HEIGHT,MAX_ROW_HEIGHT);
        validateBoolean("hasHeaderRow",properties);
    }
    private void validateDimensionList(Map<String,Object> property,String key, int maxItems, int min, int max){
        if(!property.containsKey(key)) return;
        Object rawValue = property.get(key);
        if(!(rawValue instanceof List<?> list)){
            throw new InvalidPropertyValueException(key + " must be a list of numbers");
        }
        if(list.size() > maxItems){
            throw new InvalidPropertyValueException(
                    key + " cannot have more than " + maxItems + " items (got " + list.size() + ")"
            );
        }
        for (int i = 0; i < list.size(); i++) {
            Object item = list.get(i);
            if (!(item instanceof Number number)) {
                throw new InvalidPropertyValueException(
                        key + "[" + i + "] must be a number"
                );
            }
            double value = number.doubleValue();
            if (!Double.isFinite(value) || value < min || value > max) {
                throw new InvalidPropertyValueException(
                        key + "[" + i + "] must be between " + min + " and " + max
                );
            }
        }
    }
    private void validateBoolean(String key, Map<String,Object> properties){
        if(!properties.containsKey(key)) return;
        if(!(properties.get(key) instanceof Boolean)){
           throw new InvalidPropertyValueException(key + " must be a boolean");
        }
    }
    private void validateString(Map<String, Object> properties, String key, int maxLength) {
        if (!properties.containsKey(key)) return;
        Object rawValue = properties.get(key);
        if (!(rawValue instanceof String str)) {
            throw new InvalidPropertyValueException(key + " must be a string");
        }
        if (str.length() > maxLength) {
            throw new InvalidPropertyValueException(
                    key + " cannot exceed " + maxLength + " characters"
            );
        }
    }
    private void validatePropertyName(
            Map<String, Object> properties,
            Set<String> allowedProperties){
        boolean hasError = false;
        List<String> invalidProperty = new ArrayList<>();
        for(var key : properties.keySet()){
            if(key == null || !allowedProperties.contains(key)){
                hasError = true;
                invalidProperty.add(String.valueOf(key));
            }
        }
        if(hasError){
            throw new InvalidBlockPropertyException("Invalid block property used :" +
                    String.join(" ", invalidProperty));
        }
    }
}
