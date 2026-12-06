package com.antiscam.ticketing.repository;

import com.antiscam.ticketing.entity.HostFollow;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface HostFollowRepository extends JpaRepository<HostFollow, Long> {
    Optional<HostFollow> findByFollowerUserIdAndHostUserId(Long followerUserId, Long hostUserId);

    boolean existsByFollowerUserIdAndHostUserId(Long followerUserId, Long hostUserId);

    long countByHostUserId(Long hostUserId);

    List<HostFollow> findByFollowerUserId(Long followerUserId);

    @Query("SELECT f.followerUserId FROM HostFollow f WHERE f.hostUserId = :hostId")
    List<Long> findFollowerIds(@Param("hostId") Long hostId);
}
