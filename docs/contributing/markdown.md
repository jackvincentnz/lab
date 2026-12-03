# Markdown

## Where documentation goes

| Location                | Contents                                                               |
| ----------------------- | ---------------------------------------------------------------------- |
| `README.md`             | A brief description of a component and how to build, run, and test it. |
| `projects/<name>/docs/` | Explanations and procedures for one project.                           |
| `docs/overview/`        | What the repository is and why it works the way it does.               |
| `docs/platform/`        | Tools and workflows shared across the repository.                      |
| `docs/adr/`             | Architecture decisions and their consequences.                         |
| `docs/contributing/`    | Conventions for contributors.                                          |

Leave feature descriptions, design explanations, and troubleshooting out of a
component's README, so that it stays short and stays true as features change.
Put any of them that readers need in the project's or the repository's docs.

Place shared setup and workflows at the directory level that owns them. For
example, document a multi-service environment and its end-to-end tests in the
parent project README, then link to it from each app.

## Documentation site

The [documentation site](https://jack.geek.nz/lab/) publishes, in place, the
root `README.md`, `CONTRIBUTING.md`, and `AGENTS.md`, and every Markdown file
under `docs/`, `projects/`, `libs/`, `learn/`, and `tools/`, as listed in
[`content.mjs`](../website/content.mjs). It leaves out files and folders whose
names start with `_`, `__tests__` folders, the ADR template, and
`docs/website/`.

[`sidebars.mjs`](../website/sidebars.mjs) gives each tab its folders, so a new
page appears in its folder's tab without a sidebar change:

| Tab        | Folders                                    |
| ---------- | ------------------------------------------ |
| Overview   | `README.md`, `docs/overview/`, `AGENTS.md` |
| Projects   | `projects/`, `libs/`, `learn/`             |
| Platform   | `docs/platform/`                           |
| Decisions  | `docs/adr/`                                |
| Contribute | `CONTRIBUTING.md`, `docs/contributing/`    |

A subfolder becomes a category, with its `README.md` as the category page; a
folder without a README can use a `_category_.json` for its label. `tools/`
belongs to no tab, so a README there joins a category through
[`attached-docs.mjs`](../website/attached-docs.mjs). The site build fails when a
page is in no sidebar or a link or anchor is broken. See the
[website README](../website/README.md) to preview the site.

A project or library README lists the libraries it depends on in `uses` front
matter, as folders such as `libs/identity`; only a library with a README can be
listed. A decision record lists the folders it is about in `affects`. The site
shows a Connections box on each README that has any, with what it uses, what
uses it, and the decisions that affect it, and adds "Affects" to each decision
record's status line. The build fails when either field is not a list, names
the page itself, or names a folder without a published README.

## Writing

- Start a README with a brief description, then the commands to build, run, and
  test, with where to run them and essential details such as development URLs,
  so that readers can get it running quickly.
- Keep READMEs for similar components consistent in structure and command
  presentation, so that readers know where to look.
- Keep docs concise, so that they are quick to read and to keep current.
- Write for a reader new to the topic: plain words, one idea per sentence, a
  definition for a term an engineer may not know, and a table when you compare
  cases, so that a reader can follow it without working at it.
- Update every doc statement about behavior you change in the same PR, so that
  the docs stay true.
- State goals and behavior in the user's terms, not the rules, configuration, or
  lists of cases that implement them, so that docs stay true when the
  implementation changes.
- Link to the document that owns a topic instead of repeating it, so that each
  fact has one place to update.
- Describe the current state, without change history or completed work, so that
  docs stay true as the code changes.
- Follow the [Markdown style](style.md#markdown-format) for lists.
