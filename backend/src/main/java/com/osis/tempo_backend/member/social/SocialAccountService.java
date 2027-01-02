package com.osis.tempo_backend.member.social;

import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.entity.UserSettingEntity;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.repository.UserSettingRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

// Spring Security 외부 신원 검증 성공 후 호출한다. 계정 연결의 기준은 이메일이 아닌 provider + ID이다.
@Service
public class SocialAccountService {
    private final SocialAccountRepository socialAccounts;
    private final UserRepository users;
    private final UserSettingRepository settings;

    public SocialAccountService(SocialAccountRepository socialAccounts, UserRepository users, UserSettingRepository settings) {
        this.socialAccounts = socialAccounts;
        this.users = users;
        this.settings = settings;
    }

    @Transactional
    public UUID signIn(String provider, String providerUserId, String displayName) {
        if (!"google".equals(provider) && !"naver".equals(provider) && !"kakao".equals(provider)) {
            throw new BadCredentialsException("지원하지 않는 소셜 인증입니다.");
        }
        if (providerUserId == null || providerUserId.isBlank() || providerUserId.length() > 255) {
            throw new BadCredentialsException("소셜 계정 식별자를 확인하지 못했습니다.");
        }
        SocialAccount account = this.socialAccounts.findByProviderAndProviderUserId(provider, providerUserId);
        UserEntity user;
        if (account == null) {
            String name = displayName;
            if (name == null || name.isBlank() || name.length() > 100) name = provider + " 사용자";
            // 이메일이 같아도 기존 일반 계정에 합치지 않는다. 외부 이메일을 요청하거나 저장하지 않는다.
            user = this.users.save(new UserEntity(null, name));
            this.settings.save(new UserSettingEntity(user));
            this.socialAccounts.saveAndFlush(new SocialAccount(user.getId(), provider, providerUserId));
        } else {
            user = this.users.findById(account.getUserId()).orElse(null);
        }
        if (user == null || user.getStatus() != UserStatus.ACTIVE) {
            throw new BadCredentialsException("인증 회원을 찾을 수 없습니다.");
        }
        user.recordSuccessfulLogin();
        return user.getId();
    }
}
