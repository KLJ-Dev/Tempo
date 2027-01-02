package com.osis.tempo_backend.workspace.service;

import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.workspace.dto.WorkspaceDtos.*;
import com.osis.tempo_backend.workspace.repository.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

// Session 회원을 기준으로 소유권을 확인하고 Moment 단위 revision으로 다른 기기의 덮어쓰기를 막는다.
@Service
public class WorkspaceService {
    private final AuthService auth;
    private final ChapterRepository chapters;
    private final WorkspaceRepository workspace;

    public WorkspaceService(AuthService auth, ChapterRepository chapters, WorkspaceRepository workspace) {
        this.auth = auth;
        this.chapters = chapters;
        this.workspace = workspace;
    }

    private UUID owner(String principal, boolean write) {
        UUID id = this.auth.currentUser(principal).id();
        if (write && this.chapters.lockOwner(id) == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return id;
    }
    private void requireMoment(UUID user, UUID moment) {
        if (!this.workspace.ownsMoment(user,moment)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    @Transactional(readOnly = true)
    public Preferences preferences(String principal) {
        return new Preferences(this.workspace.preferences(this.owner(principal,false)));
    }
    @Transactional
    public void savePreferences(String principal, Preferences request) {
        UUID user = this.owner(principal,true);
        if (request == null || !this.validJson(request.preferences(), 20000)) this.bad();
        this.workspace.savePreferences(user,request.preferences());
    }
    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Document read(String principal, UUID moment) {
        this.requireMoment(this.owner(principal,false),moment);
        return this.workspace.read(moment);
    }
    @Transactional
    public long save(String principal, UUID moment, Document document) {
        this.requireMoment(this.owner(principal,true),moment);
        this.validate(document);
        Document previous = this.workspace.read(moment);
        if (previous.revision() != document.revision()) throw new ResponseStatusException(HttpStatus.CONFLICT,"다른 기기에서 변경되었습니다. 새로고침 전에 미저장 내용을 확인해 주세요.");
        this.workspace.save(moment,document);
        return document.revision()+1;
    }
    private void bad() { throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Moment 저장 형식 또는 제한을 확인해 주세요."); }
    private boolean validJson(String value, int max) { return value != null && value.length() <= max; }
    private void date(String value) {
        try { LocalDate.parse(value); } catch (RuntimeException ex) { this.bad(); }
    }
    private void validate(Document d) {
        if (d == null || d.revision()<0 || !this.validJson(d.layout(),50000) || d.templates()==null || d.templates().size()>100) this.bad();
        Set<String> ids = new HashSet<>();
        long size = d.layout().length();
        for (Template t : d.templates()) {
            if (t==null || t.id()==null || !t.id().matches("[A-Za-z0-9_-]{1,100}") || !ids.add(t.id()) ||
                    (!"calendar".equals(t.type()) && !"databox".equals(t.type())) ||
                    t.x()<0 || t.x()>23 || t.y()<0 || t.y()>1000000 || t.width()<1 || t.width()>24 || t.x()+t.width()>24 ||
                    t.height()<1 || t.height()>1000000 || !this.validJson(t.settings(),200000) ||
                    t.entries()==null || t.columns()==null || t.rows()==null || t.entries().size()>2000 || t.columns().size()>100 || t.rows().size()>2000) this.bad();
            size += t.settings().length();
            if ("calendar".equals(t.type()) && (!t.columns().isEmpty() || !t.rows().isEmpty())) this.bad();
            if ("databox".equals(t.type()) && !t.entries().isEmpty()) this.bad();
            Set<String> dates = new HashSet<>();
            for (Entry e : t.entries()) {
                if (e==null || e.id()==null || e.date()==null || !dates.add(e.date()) || e.memo()==null || e.memo().length()>20000) this.bad();
                this.date(e.date());
                size+=e.memo().length();
            }
            for (String c : t.columns()) {
                if (c==null || c.length()>100) this.bad();
                size+=c.length();
            }
            Set<UUID> rows = new HashSet<>();
            for (Row r : t.rows()) {
                if (r==null || r.id()==null || !rows.add(r.id()) || !this.validJson(r.values(),100000)) this.bad();
                if (r.date()!=null) this.date(r.date());
                size+=r.values().length();
            }
            if (size>2000000) this.bad();
        }
    }
}
