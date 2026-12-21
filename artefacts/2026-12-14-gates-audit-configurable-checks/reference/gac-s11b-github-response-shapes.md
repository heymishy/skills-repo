# Recorded shapes of the GitHub answers gac-s11b reads

**Recorded 2026-12-22 by running the two queries below, read only, against a public repository's own pull requests (the one this feature lives in). Logins and titles are replaced with placeholders; the field names, nesting and value types are the real ones.** This file is the source for the test doubles of gac-s11b: a double is shaped like the answers here, never like what the code would find convenient (CLAUDE.md, mock-shape verification when reusing an adapter for a new purpose).

Why GraphQL and not the repository path adapter: the adapter used by the rule file reader (`getFetchRepoPath`) only reads repository contents. GitHub's REST list of pull requests cannot be filtered by changed path, so finding the pull requests that change one file would need one extra request per pull request, which cannot finish within the page's 1.5 second limit. The GraphQL endpoint (`POST https://api.github.com/graphql`, header `Authorization: Bearer <the signed-in person's own token>`) answers the whole question in two requests. The sign-in asks for the `repo` scope (`src/web-ui/auth/oauth-adapter.js`), which covers private repositories.

## Request 1: the open pull requests, and the last merged change to the file

Variables: `owner`, `name`. The path is a constant of the adapter, `governance/tenant-rules.json`, never taken from a request.

```
query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
  defaultBranchRef{name target{... on Commit{oid
    history(first:1,path:"governance/tenant-rules.json"){nodes{oid committedDate
      associatedPullRequests(first:3){nodes{number title merged state author{login} mergedBy{login}
        reviews(first:100){nodes{state submittedAt author{login}}}}}}}}}}
  pullRequests(first:30,states:[OPEN],orderBy:{field:UPDATED_AT,direction:DESC}){nodes{
    number title state isDraft headRefOid author{login}
    files(first:100){totalCount nodes{path}}
    reviews(first:100){totalCount nodes{state submittedAt author{login}}}}}}}
```

Real shape of the merged part (field names and types as returned):

```json
{"data":{"repository":{"defaultBranchRef":{"name":"master","target":{"oid":"<40 hex>","history":{"nodes":[
  {"oid":"<40 hex>","committedDate":"2026-12-21T23:17:29Z","associatedPullRequests":{"nodes":[
    {"number":1227,"title":"<title>","merged":true,"state":"MERGED","author":{"login":"<login>"},"mergedBy":{"login":"<login>"},
     "reviews":{"nodes":[]}}]}}]}}}}}}
```

Real shape of one open or merged pull request node (from the same repository's list, `states:[OPEN,MERGED]`):

```json
{"number":1230,"title":"<title>","state":"MERGED","isDraft":false,"merged":true,"mergedAt":"2026-12-21T23:06:43Z",
 "headRefOid":"<40 hex>","mergeCommit":{"oid":"<40 hex>"},"author":{"login":"<login>"},"mergedBy":{"login":"<login>"},
 "files":{"nodes":[{"path":"src/web-ui/server.js"}],"totalCount":8},
 "reviews":{"nodes":[],"totalCount":0}}
```

Facts the shapes show, each of which a test must reproduce:
- `files(first:100)` returns at most 100 paths and a `totalCount`; a pull request of more than 100 files may change the rule file outside the first 100, so the view says how many files were checked when `totalCount` is over 100 (never "no pull request changes the file" for such a pull request).
- `reviews.nodes` is empty for a pull request nobody reviewed (the common case in this repository: the author merges their own work with no review). `mergedBy` can be `null` (the account was deleted) and so can `author`; both must be shown as `unknown`, never fail.
- A review's `state` is one of `APPROVED`, `CHANGES_REQUESTED`, `COMMENTED`, `DISMISSED`, `PENDING`. One person can have several reviews, oldest first by `submittedAt` (`submittedAt` is `null` for a `PENDING` one, which is never counted).
- `history(first:1,path:...)` answers the newest commit on the default branch that changed the file; `associatedPullRequests` lists the pull requests that commit came through (empty for a direct push).

## Request 2: the text of the file at each listed head, and at the commit that last changed it

One request, with one alias per listed pull request (at most 11: ten open plus the merged one), built from commit ids the first answer returned (40 hexadecimal characters, checked before use; never from a request):

```
query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
  p1: object(expression:"<headRefOid>:governance/tenant-rules.json"){... on Blob{byteSize isTruncated text}}
  p2: object(expression:"<headRefOid>:governance/tenant-rules.json"){... on Blob{byteSize isTruncated text}}
  m:  object(expression:"<oid of the history node>:governance/tenant-rules.json"){... on Blob{byteSize isTruncated text}}}}
```

Real shape: `"p1":{"byteSize":1179,"isTruncated":false,"text":"{\n  \"schemaVersion\": 1, ..."}`. An alias for a path that does not exist at that commit is `null` (no error, no `errors` entry). A text longer than the interpreter's 10240 byte limit is passed through as it is (the interpreter gives its own malformed reason); a blob over 1 MB comes back with `isTruncated` true and is shown as `could not be read: too large`.

## Errors (what the adapter must classify)

- HTTP 401: the token is no longer valid. HTTP 403 or a body with `errors[].type` of `FORBIDDEN` or `RATE_LIMITED`: no access, or the limit. Both are class `no-access`.
- `errors[].type` of `NOT_FOUND` with `data.repository` null: the repository is not visible to this token (class `repository-not-visible`, the reader's own word).
- Any other failure or a timeout: `fetch-failed` or `timeout`. A body that is not the shape above: `fetch-failed`. No class ever holds the token, the answer or any text.
