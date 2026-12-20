'use strict';

// gac-s10b2b1: the one source for the rule file recovery wording. The nine class sentences, the statuses and the malformed
// sentence moved here word for word from routes/journey.js (gac-s10b1c1); the confirm refusal and the gates view both require
// this module, so the view cannot drift from the refusal. No behaviour: constants only.

const UNREADABLE = {
  'repository-not-visible': { status: 502, sentence: 'Your sign-in cannot see this repository, or it is empty. Ask a repository owner to give you access, then confirm again.' },
  'fetch-failed': { status: 502, sentence: 'GitHub refused or failed the request (for example an expired sign-in, a rate limit, or an organisation approval or single sign-on restriction that answers 403). Sign in again, or ask an organisation owner to approve the application, then confirm again.' },
  'timeout': { status: 504, sentence: 'GitHub did not answer in time. Confirm again in a minute.' },
  'not-a-file': { status: 422, sentence: 'governance/tenant-rules.json is a folder, a link or a submodule. Replace it with a plain file, then confirm again.' },
  'reader-not-wired': { status: 503, sentence: 'The platform could not read rule files (a configuration fault). Tell your platform team.' },
  'product-not-found': { status: 503, sentence: 'This journey\'s product could not be found for your organisation. Tell your platform team.' },
  'provider-unsupported': { status: 503, sentence: 'This product\'s repository is not on GitHub, and rule files can only be read from GitHub. Tell your platform team.' },
  'lookup-failed': { status: 503, sentence: 'The platform could not look up this product (a database fault). Tell your platform team.' },
  'tenant-mismatch': { status: 404, sentence: 'This journey does not belong to your organisation. Check that you are signed in to the right organisation.' }
};

const MALFORMED_SENTENCE = 'Fix the file at governance/tenant-rules.json and commit it; it is read again automatically within 5 minutes (another server can take that long too), then confirm again.';

// gac-s10b2b2: the one copy of the sentence the confirm refusal adds for the eight classes whose recovery is a refresh (the journey id's product id is a UUID).
const REFRESH_SENTENCE = ' Or press refresh on the gates view for this product.';

module.exports = { UNREADABLE, MALFORMED_SENTENCE, REFRESH_SENTENCE };
