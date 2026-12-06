import { useState } from "react";
import { formatDate } from "../engine/dates";
import { contractLine, personality, rating, reputation, ROLE_INFO, ROLES, severance, stars } from "../engine/staff";
import type { GameState, Role, Staff } from "../engine/types";

/** Football Manager colouring: 1-5 poor, 6-10 average, 11-15 good, 16-20 excellent. */
export function attrClass(v: number) {
  return v <= 5 ? "a-poor" : v <= 10 ? "a-avg" : v <= 15 ? "a-good" : "a-elite";
}

export function AttributeList({ staff }: { staff: Staff }) {
  return (
    <ul className="attrs">
      {Object.entries(staff.attributes).map(([k, v]) => (
        <li key={k}>
          <span>{k}</span>
          <span className={`attr ${attrClass(v)}`}>{v}</span>
        </li>
      ))}
    </ul>
  );
}

function StaffCard({ st, children, candidate }: { st: Staff; children?: React.ReactNode; candidate?: boolean }) {
  return (
    <div className="staff-card">
      <div className="staff-top">
        <div className="avatar">{st.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</div>
        <div>
          <div className="staff-name">{st.name}</div>
          <div className="muted small">{st.age} years old · {personality(st)}</div>
          <div className="stars" title={`Overall ${rating(st).toFixed(1)} / 20`}>{stars(rating(st))}</div>
        </div>
      </div>
      <AttributeList staff={st} />
      {!candidate && <div className="muted small">{contractLine(st)}</div>}
      {children}
    </div>
  );
}

export function StaffScreen({ game, onSearch, onHire, onSack, delegation }: {
  game: GameState;
  delegation?: React.ReactNode;
  onSearch: (r: Role) => void;
  onHire: (r: Role, id: string) => void;
  onSack: (r: Role) => void;
}) {
  const [selected, setSelected] = useState<Role>(game.staff.safety ? "coo" : "safety");
  const st = game.staff[selected];
  const shortlist = game.candidates[selected];
  return (
    <div className="screen staff-screen">
      <div className="col">
      <div className="panel">
        <h2>Executive team</h2>
        <table className="table clickable">
          <thead><tr><th>Role</th><th>Name</th><th>Age</th><th>Ability</th><th>Contract</th></tr></thead>
          <tbody>
            {ROLES.map((r) => {
              const p = game.staff[r];
              return (
                <tr key={r} className={selected === r ? "selected" : ""} onClick={() => setSelected(r)}>
                  <td>{ROLE_INFO[r].title}</td>
                  <td>{p ? p.name : <span className="vacant-tag">VACANT</span>}</td>
                  <td>{p?.age ?? ""}</td>
                  <td className="stars">{p ? stars(rating(p)) : ""}</td>
                  <td>{p ? formatDate(p.contractUntil) : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted small">
          Your reputation ({Math.round(reputation(game))}) decides how good the candidates are. A failing railway attracts weaker applicants.
        </p>
      </div>
      {delegation}
      </div>

      <div className="panel">
        <h2>{ROLE_INFO[selected].title}</h2>
        <p className="muted">{ROLE_INFO[selected].effect}</p>
        {st ? (
          <StaffCard st={st}>
            <button className="danger" onClick={() => { if (confirm(`Release ${st.name}? Severance: $${severance(game, st)}M.`)) onSack(selected); }}>
              Release (severance ${severance(game, st)}M)
            </button>
          </StaffCard>
        ) : (
          <p className="vacant-note">This post is vacant. Nobody advises you on these decisions, and the area suffers until you appoint someone.</p>
        )}
        <div className="row">
          <button className="primary" onClick={() => onSearch(selected)}>
            {shortlist ? "New shortlist" : "Ask the headhunter for a shortlist"} ($0.3M)
          </button>
        </div>
        {shortlist && (
          <>
            <h2>Shortlist</h2>
            <div className="candidates">
              {shortlist.map((c) => (
                <StaffCard key={c.id} st={c} candidate>
                  <div className="muted small">Asking ${c.salary}k a year, four-year contract</div>
                  <button className="primary" onClick={() => onHire(selected, c.id)}>
                    {st ? `Replace ${st.name.split(" ")[0]}` : "Appoint"}
                  </button>
                </StaffCard>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
