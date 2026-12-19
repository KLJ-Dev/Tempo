package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.dto.setting.UserSettingResponse;
import com.osis.tempo_backend.member.entity.UserSettingEntity;
import com.osis.tempo_backend.member.repository.UserSettingRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserSettingService {

    private final UserSettingRepository userSettingRepository;

    public UserSettingService(
            UserSettingRepository userSettingRepository
    ) {
        this.userSettingRepository = userSettingRepository;
    }

    // 회원 환경설정 조회
    @Transactional(readOnly = true)
    public UserSettingResponse getUserSetting(UUID userId) {

        UserSettingEntity userSettingEntity =
                this.userSettingRepository.findById(userId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "조회된 UserSetting이 존재하지 않습니다."
                                )
                        );

        return toResponse(userSettingEntity);
    }

    // Entity -> DTO 변환
    private UserSettingResponse toResponse(
            UserSettingEntity userSettingEntity
    ) {
        return new UserSettingResponse(
                userSettingEntity.getUserId(),
                userSettingEntity.getLanguage(),
                userSettingEntity.getTimezone(),
                userSettingEntity.getStartPage(),
                userSettingEntity.getTheme(),
                userSettingEntity.getFontFamily(),
                userSettingEntity.getDefaultZoom(),
                userSettingEntity.getAccentColor(),
                userSettingEntity.isAutoSave(),
                userSettingEntity.getDefaultTextFormat(),
                userSettingEntity.getWeekStartDay(),
                userSettingEntity.isNotifyShare(),
                userSettingEntity.isNotifyProject(),
                userSettingEntity.isNotifyEmail(),
                userSettingEntity.getUpdatedAt()
        );
    }
}