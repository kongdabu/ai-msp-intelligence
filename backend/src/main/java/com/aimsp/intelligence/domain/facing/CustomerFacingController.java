package com.aimsp.intelligence.domain.facing;

import com.aimsp.intelligence.dto.FdeDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/engagements/{engagementId}")
@RequiredArgsConstructor
public class CustomerFacingController {

    private final CustomerFacingService customerFacingService;

    // ── 이해관계자 ──

    @GetMapping("/stakeholders")
    public ResponseEntity<List<FdeDto.StakeholderResponse>> listStakeholders(@PathVariable Long engagementId) {
        return ResponseEntity.ok(customerFacingService.listStakeholders(engagementId));
    }

    @PostMapping("/stakeholders")
    public ResponseEntity<FdeDto.StakeholderResponse> createStakeholder(
            @PathVariable Long engagementId,
            @Valid @RequestBody FdeDto.StakeholderRequest request) {
        return ResponseEntity.ok(customerFacingService.createStakeholder(engagementId, request));
    }

    @PutMapping("/stakeholders/{stakeholderId}")
    public ResponseEntity<FdeDto.StakeholderResponse> updateStakeholder(
            @PathVariable Long engagementId,
            @PathVariable Long stakeholderId,
            @Valid @RequestBody FdeDto.StakeholderRequest request) {
        return ResponseEntity.ok(customerFacingService.updateStakeholder(engagementId, stakeholderId, request));
    }

    @DeleteMapping("/stakeholders/{stakeholderId}")
    public ResponseEntity<Void> deleteStakeholder(
            @PathVariable Long engagementId,
            @PathVariable Long stakeholderId) {
        customerFacingService.deleteStakeholder(engagementId, stakeholderId);
        return ResponseEntity.noContent().build();
    }

    // ── 미팅 ──

    @GetMapping("/meetings")
    public ResponseEntity<List<FdeDto.MeetingResponse>> listMeetings(@PathVariable Long engagementId) {
        return ResponseEntity.ok(customerFacingService.listMeetings(engagementId));
    }

    @PostMapping("/meetings")
    public ResponseEntity<FdeDto.MeetingResponse> createMeeting(
            @PathVariable Long engagementId,
            @Valid @RequestBody FdeDto.MeetingRequest request) {
        return ResponseEntity.ok(customerFacingService.createMeeting(engagementId, request));
    }

    @PutMapping("/meetings/{meetingId}")
    public ResponseEntity<FdeDto.MeetingResponse> updateMeeting(
            @PathVariable Long engagementId,
            @PathVariable Long meetingId,
            @Valid @RequestBody FdeDto.MeetingRequest request) {
        return ResponseEntity.ok(customerFacingService.updateMeeting(engagementId, meetingId, request));
    }

    @DeleteMapping("/meetings/{meetingId}")
    public ResponseEntity<Void> deleteMeeting(
            @PathVariable Long engagementId,
            @PathVariable Long meetingId) {
        customerFacingService.deleteMeeting(engagementId, meetingId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/meetings/{meetingId}/brief")
    public ResponseEntity<FdeDto.MeetingResponse> generateMeetingBrief(
            @PathVariable Long engagementId,
            @PathVariable Long meetingId) {
        return ResponseEntity.ok(customerFacingService.generateMeetingBrief(engagementId, meetingId));
    }

    @PostMapping("/meetings/{meetingId}/analyze")
    public ResponseEntity<FdeDto.MeetingResponse> analyzeMeetingNotes(
            @PathVariable Long engagementId,
            @PathVariable Long meetingId,
            @RequestBody(required = false) Map<String, String> body) {
        String rawNotes = body != null ? body.get("rawNotes") : null;
        return ResponseEntity.ok(customerFacingService.analyzeMeetingNotes(engagementId, meetingId, rawNotes));
    }

    // ── 액션 아이템 ──

    @GetMapping("/actions")
    public ResponseEntity<List<FdeDto.ActionItemResponse>> listActionItems(@PathVariable Long engagementId) {
        return ResponseEntity.ok(customerFacingService.listActionItems(engagementId));
    }

    @PostMapping("/actions")
    public ResponseEntity<FdeDto.ActionItemResponse> createActionItem(
            @PathVariable Long engagementId,
            @Valid @RequestBody FdeDto.ActionItemRequest request) {
        return ResponseEntity.ok(customerFacingService.createActionItem(engagementId, request));
    }

    @PutMapping("/actions/{actionId}")
    public ResponseEntity<FdeDto.ActionItemResponse> updateActionItem(
            @PathVariable Long engagementId,
            @PathVariable Long actionId,
            @Valid @RequestBody FdeDto.ActionItemRequest request) {
        return ResponseEntity.ok(customerFacingService.updateActionItem(engagementId, actionId, request));
    }

    @DeleteMapping("/actions/{actionId}")
    public ResponseEntity<Void> deleteActionItem(
            @PathVariable Long engagementId,
            @PathVariable Long actionId) {
        customerFacingService.deleteActionItem(engagementId, actionId);
        return ResponseEntity.noContent().build();
    }
}
