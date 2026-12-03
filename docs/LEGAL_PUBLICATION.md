# Legal Publication

Every legal document has a structured entry in
`src/content/legal-publication.json`. Draft entries must remain `draft`,
noindex/no-follow, and have no effective date or approval review.

The CI legal script fails if a published entry lacks version, effective date,
and review metadata. Qualified operator/legal approval is still required.
