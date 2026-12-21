package com.osis.tempo_backend.member.service;

import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.repository.UserCredentialRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;
    private final UserCredentialRepository userCredentialRepository;

    public CustomUserDetailsService(
            UserRepository userRepository,
            UserCredentialRepository userCredentialRepository
    ) {
        this.userRepository = userRepository;
        this.userCredentialRepository = userCredentialRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username)
            throws UsernameNotFoundException {

        String email = username.strip()
                .toLowerCase(Locale.ROOT);

        UserCredentialEntity credential =
                userCredentialRepository.findByLoginEmail(email)
                        .orElseThrow(() ->
                                new UsernameNotFoundException(
                                        "회원을 찾을 수 없습니다."
                                )
                        );

        UserEntity user =
                userRepository.findById(credential.getUserId())
                        .orElseThrow(() ->
                                new UsernameNotFoundException(
                                        "회원을 찾을 수 없습니다."
                                )
                        );

        return User.withUsername(credential.getLoginEmail())
                .password(credential.getPasswordHash())
                .roles("USER")
                .disabled(user.getStatus() != UserStatus.ACTIVE)
                .build();
    }
}
