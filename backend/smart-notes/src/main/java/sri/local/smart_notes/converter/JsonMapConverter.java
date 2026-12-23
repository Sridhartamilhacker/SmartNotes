package sri.local.smart_notes.converter;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.util.Map;

@Converter
public class JsonMapConverter implements AttributeConverter<Map<String, Object>, String> {
    private static final JsonMapper MAPPER = JsonMapper.shared();
    private static final TypeReference<Map<String,Object>> MAP_TYPE = new TypeReference<>(){};
    @Override
    public String convertToDatabaseColumn(Map<String, Object> attribute) {
        if(attribute == null || attribute.isEmpty()){
            return null;
        }
        return MAPPER.writeValueAsString(attribute);
    }

    @Override
    public Map<String, Object> convertToEntityAttribute(String dbData) {
        if(dbData == null || dbData.isBlank()){
            return null;
        }
        return MAPPER.readValue(dbData,MAP_TYPE);
    }
}
