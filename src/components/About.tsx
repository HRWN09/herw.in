import { stack } from "@/content/site";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 lg:grid-cols-12">
        <div className="reveal lg:col-span-6">
          <h2 id="about-title" className="text-3xl font-medium tracking-tight sm:text-4xl">
            About
          </h2>
          <div className="mt-6 max-w-[58ch] space-y-5 text-lg leading-relaxed text-muted">
            <p>
              I enjoy projects where an algorithm or a model does the interesting work, and I
              like building everything around it too: the data, the API and the interface people
              actually use.
            </p>
            <p>
              Next up: Bayesian belief states for NeuroPath, a problem a day on LeetCode, and my
              first hackathon.
            </p>
          </div>
        </div>

        <dl className="reveal grid grid-cols-2 gap-x-8 gap-y-10 self-end lg:col-span-6">
          {stack.map((g) => (
            <div key={g.group}>
              <dt className="text-sm font-medium">{g.group}</dt>
              <dd className="mt-3">
                <ul className="space-y-1.5 text-muted">
                  {g.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
