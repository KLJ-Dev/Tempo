package com.osis.tempo_backend.member.controller;

import com.osis.tempo_backend.member.dto.user.UserRegisterRequest;
import com.osis.tempo_backend.member.dto.user.UserLoginRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.http.ResponseEntity;
import java.util.Map;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// @RestController: HTTP 요청을 받아 반환 객체를 JSON 응답으로 변환하는 진입점이다.
// @RequestMapping: 이 클래스의 모든 API에 공통 경로를 지정한다.
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    // 회원가입 및 로그인 검증 업무를 위임하는 서비스 객체.
    private final AuthService authService;

    // 인증정보를 Session에 저장/복원하는 객체. SecurityConfig에서 생성한 Bean을 공유한다.
    private final SecurityContextRepository securityContextRepository;
    // 로그인할 때 세션 ID를 바꾸고 이전 CSRF 토큰을 갱신하는 전략이다.
    private final SessionAuthenticationStrategy sessionAuthenticationStrategy;

    // 생성자 주입: 스프링이 위 세 객체를 만들어 전달한다. 생성자가 하나이므로 @Autowired는 생략한다.
    public AuthController(
            AuthService authService,
            SecurityContextRepository securityContextRepository,
            SessionAuthenticationStrategy sessionAuthenticationStrategy
    ) {
        this.authService = authService;
        this.securityContextRepository = securityContextRepository;
        this.sessionAuthenticationStrategy = sessionAuthenticationStrategy;
    }

    // @PostMapping: POST /api/auth/register 요청을 연결한다.
    // @ResponseStatus: 가입 성공 시 HTTP 201 Created를 반환한다.
    // @RequestBody: 요청 JSON을 UserRegisterRequest DTO로 변환한다.
    // 인증 요청은 먼저 SecurityFilterChain의 접근 정책과 CSRF 검사를 통과해야 한다.
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@RequestBody UserRegisterRequest request){
        return this.authService.register(request);
    }

    // CSRF 토큰은 브라우저가 의도하지 않은 요청을 보내도록 유도하는 공격을 방어한다.
    // 로그인 인증 요청용 Token과는 목적이 다르다.
    // GET: 브라우저는 POST 요청 전에 이 API로 CSRF 토큰과 헤더 이름을 읽는다.
    // 토큰을 실제로 읽으면 Spring Security가 지연 생성한 토큰을 Session에 저장한다.
    @GetMapping("/csrf")
    public ResponseEntity<Map<String, String>> csrf(CsrfToken token) {
        return ResponseEntity.ok().header("Cache-Control", "no-store")
                .body(Map.of("token", token.getToken(), "headerName", token.getHeaderName()));
    }

    // POST: 이메일/비밀번호 인증 성공 후 Session에 로그인 상태를 저장한다.
    // 중단점 1: authService.login()으로 들어가 인증 흐름을 따라간다.
    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void login(
            @RequestBody UserLoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        Authentication authentication = this.authService.login(request);

        // 중단점 2: 인증 성공 시 기존 Session ID 변경 및 이전 CSRF 토큰 폐기.
        this.sessionAuthenticationStrategy.onAuthentication(authentication, httpRequest, httpResponse);

        // Authentication은 인증된 사용자와 권한 정보이고 SecurityContext는 이를 담는 보관 객체다.
        // Holder에 등록하는 이유는 현재 요청의 다른 코드에서도 인증정보를 참조할 수 있게 하기 위해서다.
        // 인증 결과를 SecurityContext에 넣고 현재 요청의 인증 상태로 등록한다.
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);

        // HTTP 요청은 서로 독립적이므로 Holder 등록만으로 다음 요청까지 인증 상태가 유지되지는 않는다.
        // Session에 Context를 저장하면 브라우저의 세션 ID로 다음 요청에서 복원할 수 있다.
        // 중단점 3: 다음 HTTP 요청에서도 로그인 상태를 유지하도록 Session에 저장한다.
        // Authentication 전체나 비밀번호를 JSON으로 반환하지 않는다.
        this.securityContextRepository.saveContext(context, httpRequest, httpResponse);
    }

    // GET: 다음 요청 때 보안 필터가 Session에서 인증정보를 복원해 Authentication을 전달한다.
    // 서버가 인증한 이메일로 실제 회원 UUID/프로필을 조회한다. 클라이언트가 전달한 사용자 ID를 신뢰하지 않는다.
    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(Authentication authentication) {
        return ResponseEntity.ok().header("Cache-Control", "no-store")
                .body(this.authService.currentUser(authentication.getName()));
    }

    // 인증 실패 이유(미가입/비밀번호 오류/비활성 등)를 구별해 외부에 노출하지 않는다.
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Map<String, String>> authenticationFailed(AuthenticationException exception) {
        if (exception instanceof AuthenticationServiceException) {
            return ResponseEntity.status(503).body(Map.of("message", "인증 서비스를 사용할 수 없습니다."));
        }
        return ResponseEntity.status(401).body(Map.of("message", "이메일 또는 비밀번호를 확인해 주세요."));
    }

    // 기존 회원가입 입력 검증 예외를 HTTP 400으로 반환한다. 내부 예외·SQL은 노출하지 않는다.
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidRequest() {
        return ResponseEntity.badRequest().body(Map.of("message", "입력 정보를 확인해 주세요. 가입된 이메일일 수 있습니다."));
    }

    // 동시 가입 시 DB 유일 제약 위반 등은 안전한 오류 메시지로 반환한다.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> conflict() {
        return ResponseEntity.status(409).body(Map.of("message", "가입 요청을 처리할 수 없습니다. 입력 정보를 확인해 주세요."));
    }
}
