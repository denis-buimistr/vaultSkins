package gg.vault.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "case_version_items")
@IdClass(CaseVersionItem.Key.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CaseVersionItem {

    @Id
    @Column(name = "case_version_id")
    private UUID caseVersionId;

    @Id
    @Column(name = "item_id")
    private UUID itemId;

    @Column(nullable = false)
    private int weight;

    @Column(nullable = false)
    private int position;

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        private UUID caseVersionId;
        private UUID itemId;
    }
}
