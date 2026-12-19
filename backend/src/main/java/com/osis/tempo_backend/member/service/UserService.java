package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.dto.user.UserUpdateRequest;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.osis.tempo_backend.member.dto.user.UserUpdateRequest;

import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository){
        this.userRepository = userRepository;
    }

    // 회원정보 조회
    @Transactional(readOnly = true)
    public UserResponse getUser(UUID userId)
    {
        UserEntity user = userRepository.findById(userId).orElseThrow(()->new IllegalArgumentException("회원을 찾을 수 없습니다."));
        return toResponse(user);
    }

    // 회원정보 수정
    @Transactional
    public UserResponse updateUser(
            UUID userId,
            UserUpdateRequest request
    ) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("회원을 찾을 수 없습니다.")
                );

        user.updateProfile(
                request.displayName(),
                request.profileImageUrl()
        );

        return toResponse(user);
    }

    // Entity -> DTO 변환
    private UserResponse toResponse(UserEntity user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getProfileImageUrl(),
                user.getStatus(),
                user.getCreatedAt()
        );
    }

}
