package com.antiscam.ticketing.repository;

import com.antiscam.ticketing.entity.HostAnnouncement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface HostAnnouncementRepository extends JpaRepository<HostAnnouncement, Long> {
    List<HostAnnouncement> findTop10ByHostUserIdOrderByCreatedAtDesc(Long hostUserId);
}
