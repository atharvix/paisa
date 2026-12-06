package com.antiscam.ticketing.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "host_follows",
        uniqueConstraints = @UniqueConstraint(name = "uq_host_follow", columnNames = {"follower_user_id", "host_user_id"}))
public class HostFollow {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "follower_user_id", nullable = false)
    private Long followerUserId;

    @Column(name = "host_user_id", nullable = false)
    private Long hostUserId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public HostFollow() {}

    public HostFollow(Long followerUserId, Long hostUserId) {
        this.followerUserId = followerUserId;
        this.hostUserId = hostUserId;
    }

    public Long getId() { return id; }
    public Long getFollowerUserId() { return followerUserId; }
    public Long getHostUserId() { return hostUserId; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
