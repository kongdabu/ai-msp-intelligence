package com.aimsp.intelligence.domain.engagement;

import com.aimsp.intelligence.dto.FdeDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/engagements")
@RequiredArgsConstructor
public class EngagementController {

    private final EngagementService engagementService;
    private final EngagementExportService exportService;

    @GetMapping("/dashboard")
    public ResponseEntity<FdeDto.WorkbenchDashboardResponse> getDashboard() {
        return ResponseEntity.ok(engagementService.getWorkbenchDashboard());
    }

    @GetMapping
    public ResponseEntity<List<FdeDto.EngagementResponse>> listEngagements(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String stage) {
        return ResponseEntity.ok(engagementService.listEngagements(status, stage));
    }

    @GetMapping("/{id}")
    public ResponseEntity<FdeDto.EngagementResponse> getEngagement(@PathVariable Long id) {
        return ResponseEntity.ok(engagementService.getEngagement(id));
    }

    @PostMapping
    public ResponseEntity<FdeDto.EngagementResponse> createEngagement(
            @Valid @RequestBody FdeDto.EngagementRequest request) {
        return ResponseEntity.ok(engagementService.createEngagement(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<FdeDto.EngagementResponse> updateEngagement(
            @PathVariable Long id,
            @Valid @RequestBody FdeDto.EngagementRequest request) {
        return ResponseEntity.ok(engagementService.updateEngagement(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteEngagement(@PathVariable Long id) {
        engagementService.deleteEngagement(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/export/markdown")
    public ResponseEntity<EngagementExportService.ExportResult> exportMarkdown(
            @PathVariable Long id,
            @RequestParam(required = false) Long revisionId) {
        return ResponseEntity.ok(exportService.exportMarkdown(id, revisionId));
    }
}
