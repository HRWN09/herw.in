import Image from "next/image";
import { Source_Serif_4 } from "next/font/google";
import photo from "@/assets/herwin.jpg";
import { resume, type Entry } from "@/content/resume";

const serif = Source_Serif_4({ subsets: ["latin"], axes: ["opsz"] });

function Entries({ items }: { items: Entry[] }) {
  return items.map((e) => (
    <article key={e.title}>
      <div className="cv-line">
        <h4>
          {e.title}
          {e.note && <span>, {e.note}</span>}
        </h4>
        <span className="cv-date">{e.date}</span>
      </div>
      {e.tools && (
        <p className="cv-tools">
          <span>{e.tools}</span>
          {e.link && <a href={e.link.href}>{e.link.label}</a>}
        </p>
      )}
      <ul>
        {e.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </article>
  ));
}

/** One A4 page. Everything is sized from the sheet's own width, so the screen, the PDF and paper all match. */
export function ResumeSheet() {
  return (
    <div className="cv-frame">
      <div className={`cv-sheet ${serif.className}`}>
        <header>
          <Image src={photo} alt="Herwin Ian Quadras" loading="eager" unoptimized />
          <div>
            <h2>{resume.name}</h2>
            <p className="cv-role">{resume.role}</p>
            <ul className="cv-contact">
              {resume.contact.map((c) => (
                <li key={c.href}>
                  <a href={c.href}>{c.label}</a>
                </li>
              ))}
              <li>{resume.place}</li>
            </ul>
          </div>
        </header>

        <section>
          <h3>Profile</h3>
          <p>{resume.summary}</p>
        </section>
        <section>
          <h3>Experience</h3>
          <Entries items={resume.experience} />
        </section>
        <section>
          <h3>Projects</h3>
          <Entries items={resume.projects} />
        </section>
        <section>
          <h3>Education</h3>
          {resume.education.map((e) => (
            <div key={e.title} className="cv-line">
              <h4>
                {e.title}
                <span>, {e.note}</span>
              </h4>
              <span className="cv-date">{e.date}</span>
            </div>
          ))}
        </section>
        <section>
          <h3>Skills</h3>
          <dl>
            {resume.skills.map((s) => (
              <div key={s.group}>
                <dt>{s.group}</dt>
                <dd>{s.items}</dd>
              </div>
            ))}
            <div>
              <dt>Spoken</dt>
              <dd>{resume.spoken}</dd>
            </div>
          </dl>
        </section>
        <section>
          <h3>Certificates and activities</h3>
          {[...resume.certificates, ...resume.activities.map((a) => ({ ...a, by: "" }))].map((c) => (
            <div key={c.title} className="cv-line">
              <p>
                {c.title}
                {c.by && <span>, {c.by}</span>}
              </p>
              {c.date && <span className="cv-date">{c.date}</span>}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
