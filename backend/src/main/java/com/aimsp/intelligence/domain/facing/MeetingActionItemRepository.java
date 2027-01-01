package com.aimsp.intelligence.domain.facing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MeetingActionItemRepository extends JpaRepository<MeetingActionItem, Long> {

    List<MeetingActionItem> findByEngagementIdOrderByDueDateAscCreatedAtDesc(Long engagementId);

    Optional<MeetingActionItem> findByIdAndEngagementId(Long id, Long engagementId);

    List<MeetingActionItem> findTop15ByStatusNotOrderByDueDateAscCreatedAtDesc(String excludedStatus);

    long countByEngagementIdAndStatusNot(Long engagementId, String excludedStatus);

    boolean existsByEngagementIdAndMeetingIdAndTitle(Long engagementId, Long meetingId, String title);

    void deleteByEngagementId(Long engagementId);
}
