package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import sri.local.smart_notes.model.dto.HealthResponse;

import java.time.Instant;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/health")
public class HealthController {
    private final HealthEndpoint healthEndpoint;

    @GetMapping
    public ResponseEntity<HealthResponse>  getHealth(){
        var health = healthEndpoint.healthForPath("db");
        if (health == null || "DOWN".equalsIgnoreCase(health.getStatus().getCode())) {
            var stat = new HealthResponse("DOWN", "DOWN", Instant.now());
            return ResponseEntity.internalServerError().body(stat);
        }
        var status = health.getStatus();
       return ResponseEntity.ok(new HealthResponse(status.getCode(),status.getCode(),Instant.now()));
    }
}
