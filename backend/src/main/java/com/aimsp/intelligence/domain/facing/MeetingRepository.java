package com.aimsp.intelligence.domain.facing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface MeetingRepository extends JpaRepository<Meeting, Long> {

    List<Meeting> findByEngagementIdOrderByMeetingDateDesc(Long engagementId);

    Optional<Meeting> findByIdAndEngagementId(Long id, Long engagementId);

    List<Meeting> findTop8ByMeetingDateAfterOrderByMeetingDateAsc(LocalDateTime since);

    List<Meeting> findTop8ByOrderByMeetingDateDesc();

    long countByEngagementId(Long engagementId);

    void deleteByEngagementId(Long engagementId);
}
