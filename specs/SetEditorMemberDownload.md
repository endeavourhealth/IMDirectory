# Exporting members during editor process

## Functional requirements

There are 3 main set editor pages

1. The set definition builder that displays the ECL definition
2. The ECL builder that is a visual builder of the set definition query.
3. The Member comparison screen which compares saved entries with entries that would be generated from the definition

The user should be able to export (download) the members from each screen and in the case of the member comparison
screen, both sets of members,

The user should be able to export as csv, tab delimited or excell work book format.

The download function should include the option to include subsumed inactive members, and the option to expand to
include a legacy code scheme members

## Technical guide

A component <DownloadByQueryOptionsDialog exists for managing the parameters of the download function and this can be
used.

This is currently called From SetDefinition.vue and therefore could be called from SetDefinitonBuilder.vue,
ECLBuilder.vue and MemberComparison.vue

Once selected a variety of means of obtaining members could be used including

1. In MemberComparison.vue the members are obtained from the member comparison local store and thus no API call is
   required
2. In SetDefinitionBuilder.vue the members are obtained via an
3. API
3. In ECLBuilder.vue the members are obtained via the 
