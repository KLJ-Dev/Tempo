package com.osis.tempo_backend.workspace.repository;

import com.osis.tempo_backend.workspace.dto.WorkspaceDtos.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

// 유연한 JSONB와 순서가 있는 하위 행을 명시적인 SQL로 한 트랜잭션에서 보관한다.
@Repository
public class WorkspaceRepository {
    private final JdbcTemplate jdbc;
    public WorkspaceRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public boolean ownsMoment(UUID user, UUID moment) {
        Integer count = this.jdbc.queryForObject("SELECT count(*) FROM moments WHERE id=? AND user_id=?", Integer.class, moment, user);
        return count != null && count == 1;
    }

    public String preferences(UUID user) {
        List<String> rows = this.jdbc.query("SELECT preferences::text FROM workspace_preferences WHERE user_id=?", new TextMapper(), user);
        if (rows.isEmpty()) return "{}";
        return rows.getFirst();
    }

    public void savePreferences(UUID user, String settings) {
        this.jdbc.update("INSERT INTO workspace_preferences(user_id,preferences) VALUES (?,CAST(? AS jsonb)) ON CONFLICT(user_id) DO UPDATE SET preferences=EXCLUDED.preferences", user, settings);
    }

    public Document read(UUID moment) {
        List<Document> layouts = this.jdbc.query("SELECT revision,layout::text FROM moment_layouts WHERE moment_id=?", new LayoutMapper(), moment);
        if (layouts.isEmpty()) return new Document(0, "{}", List.of());
        Document layout = layouts.getFirst();
        List<Template> templates = this.jdbc.query("SELECT template_id,template_type,x,y,width,height,settings::text FROM template_instances WHERE moment_id=? ORDER BY sort_order", new TemplateMapper(), moment);
        List<Template> result = new ArrayList<>();
        for (Template t : templates) {
            List<Entry> entries = this.jdbc.query("SELECT entry_date::text,entry_id,memo FROM calendar_entries WHERE moment_id=? AND template_id=? ORDER BY entry_date", new EntryMapper(), moment, t.id());
            List<String> columns = this.jdbc.query("SELECT name FROM databox_columns WHERE moment_id=? AND template_id=? ORDER BY column_order", new TextMapper(), moment, t.id());
            List<Row> rows = this.jdbc.query("SELECT row_id,record_date::text,values_json::text FROM databox_rows WHERE moment_id=? AND template_id=? ORDER BY row_order", new DataRowMapper(), moment, t.id());
            result.add(new Template(t.id(),t.type(),t.x(),t.y(),t.width(),t.height(),t.settings(),entries,columns,rows));
        }
        return new Document(layout.revision(), layout.layout(), result);
    }

    // 서비스의 소유자 잠금 및 revision 검사 이후 호출한다. 해당 Moment만 원자적으로 교체한다.
    public void save(UUID moment, Document document) {
        this.jdbc.update("INSERT INTO moment_layouts(moment_id,revision,layout) VALUES (?,?,CAST(? AS jsonb)) ON CONFLICT(moment_id) DO UPDATE SET revision=EXCLUDED.revision,layout=EXCLUDED.layout",
                moment, document.revision()+1, document.layout());
        this.jdbc.update("DELETE FROM template_instances WHERE moment_id=?", moment);
        int order = 0;
        for (Template t : document.templates()) {
            this.jdbc.update("INSERT INTO template_instances(moment_id,template_id,template_type,sort_order,x,y,width,height,settings) VALUES (?,?,?,?,?,?,?,?,CAST(? AS jsonb))",
                    moment,t.id(),t.type(),order++,t.x(),t.y(),t.width(),t.height(),t.settings());
            this.jdbc.update("INSERT INTO data_sources(moment_id,template_id) VALUES (?,?)",moment,t.id());
            for (Entry e : t.entries()) {
                this.jdbc.update("INSERT INTO calendar_entries(moment_id,template_id,entry_date,entry_id,memo) VALUES (?,?,CAST(? AS date),?,?)",moment,t.id(),e.date(),e.id(),e.memo());
            }
            int columnOrder=0;
            for (String column : t.columns()) {
                this.jdbc.update("INSERT INTO databox_columns(moment_id,template_id,column_order,name) VALUES (?,?,?,?)",moment,t.id(),columnOrder++,column);
            }
            int rowOrder=0;
            for (Row row : t.rows()) {
                this.jdbc.update("INSERT INTO databox_rows(moment_id,template_id,row_order,row_id,record_date,values_json) VALUES (?,?,?,?,CAST(? AS date),CAST(? AS jsonb))",
                        moment,t.id(),rowOrder++,row.id(),row.date(),row.values());
            }
        }
    }
    private static class TextMapper implements RowMapper<String> {
        public String mapRow(ResultSet rs,int row) throws SQLException { return rs.getString(1); }
    }
    private static class LayoutMapper implements RowMapper<Document> {
        public Document mapRow(ResultSet rs,int row) throws SQLException { return new Document(rs.getLong(1),rs.getString(2),List.of()); }
    }
    private static class TemplateMapper implements RowMapper<Template> {
        public Template mapRow(ResultSet rs,int row) throws SQLException {
            return new Template(rs.getString(1),rs.getString(2),rs.getInt(3),rs.getInt(4),rs.getInt(5),rs.getInt(6),rs.getString(7),List.of(),List.of(),List.of());
        }
    }
    private static class EntryMapper implements RowMapper<Entry> {
        public Entry mapRow(ResultSet rs,int row) throws SQLException { return new Entry(rs.getString(1),rs.getObject(2,UUID.class),rs.getString(3)); }
    }
    private static class DataRowMapper implements RowMapper<Row> {
        public Row mapRow(ResultSet rs,int row) throws SQLException { return new Row(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3)); }
    }
}
