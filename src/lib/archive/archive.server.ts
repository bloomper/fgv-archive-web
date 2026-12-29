import "server-only";

import { cache } from "react";
import { graphql } from "@/gql";
import { GraphQLRequestError, runQuery } from "@/lib/graphql.server";
import type { KeyInput, MissingFilter, PartFilter, SpexFilter } from "@/gql/graphql";

const MeQuery = graphql(`
    query Me {
        me { username displayName roles }
        settings { welcomeSv welcomeEn maxUploadMb manuscriptRestricted arrangementRestricted maxShareLinkMonths }
    }
`);

const HomeQuery = graphql(`
    query Home {
        categories { id name spexCount }
        years
        recentVersions(limit: 12) {
            ...VersionFields
            manuscript { id title kind { id name } spex { ...SpexBrief } }
            arrangement { id number { id title position spex { ...SpexBrief } } }
        }
    }
`);

const BrowseQuery = graphql(`
    query Browse { categories { id name spexCount } years }
`);

const SpexListQuery = graphql(`
    query SpexList($filter: SpexFilter) {
        spexList(filter: $filter) {
            ...SpexBrief posterUrl manuscriptCount arrangementCount
            revivals { ...SpexBrief manuscriptCount arrangementCount }
        }
    }
`);

const SpexPageQuery = graphql(`
    query SpexPage($id: ID!) {
        spex(id: $id) {
            ...SpexBrief numbersInherited manuscriptCount arrangementCount
            original { ...SpexBrief }
            revivals { ...SpexBrief }
            manuscripts {
                id title authors description trashed
                kind { id name position }
                versions { ...VersionFields }
            }
            characters { id name }
            numbers {
                id spexId act position title originalSong retired
                arrangement {
                    id trashed
                    versions { id label published restricted recommended trashed key { tonic mode } usedIn { ...SpexBrief } }
                }
            }
        }
    }
`);

const SpexArrangementsQuery = graphql(`
    query SpexArrangements($id: ID!, $parts: PartFilter) {
        spex(id: $id) {
            ...SpexBrief
            arrangements(parts: $parts) {
                id
                number { id position title }
                partsVersion(usedIn: $id) { id label files(parts: $parts) { ...FileFields } }
            }
        }
        instruments { ...InstrumentBrief }
    }
`);

const ManuscriptQuery = graphql(`
    query Manuscript($id: ID!) {
        manuscript(id: $id) {
            id spexId title authors description trashed createdAt book volume publishedYear
            kind { id name retired book }
            songs { position numberId title textOnly number { id title position spex { ...SpexBrief } } }
            spex { ...SpexBrief revivals { ...SpexBrief } }
            versions {
                ...VersionFields
                files { ...FileFields }
                usedIn { id numbers { id position title arrangement { id } } }
            }
        }
    }
`);

const ArrangementQuery = graphql(`
    query Arrangement($id: ID!, $parts: PartFilter) {
        arrangement(id: $id) {
            id numberId description trashed createdAt
            number { id spexId position title originalSong spex { ...SpexBrief original { ...SpexBrief } revivals { ...SpexBrief } } }
            versions {
                ...VersionFields
                files(parts: $parts) { ...FileFields }
                allFiles: files { id role { id } instruments { id } transposition { pitch octave } }
            }
        }
        instruments { ...InstrumentBrief }
    }
`);

const SpexifyTracksQuery = graphql(`
    query SpexifyTracks($numberId: ID!) {
        number(id: $numberId) { id spexifyTracks { trackId albumId albumTitle } }
    }
`);

const VersionQuery = graphql(`
    query Version($id: ID!) {
        version(id: $id) {
            ...VersionFields
            files { ...FileFields }
            manuscript { id title spexId spex { ...SpexBrief revivals { ...SpexBrief } } }
            arrangement { id number { id title position spexId spex { ...SpexBrief original { ...SpexBrief } revivals { ...SpexBrief } } } }
        }
    }
`);

const FileQuery = graphql(`
    query File($id: ID!) {
        file(id: $id) { ...FileFields }
    }
`);

const FileVersionQuery = graphql(`
    query FileVersion($id: ID!) {
        version(id: $id) {
            id kind parentId label canOpen restricted
            files { id title pages canOpen contentType extension }
            manuscript { id title spex { ...SpexBrief } }
            arrangement { id number { id title position spex { ...SpexBrief } } }
        }
    }
`);

const SearchQuery = graphql(`
    query Search($q: String!, $parts: PartFilter, $key: KeyInput) {
        search(q: $q, parts: $parts, key: $key) {
            spex { ...SpexBrief }
            manuscripts { id title authors spex { ...SpexBrief } }
            characters { id name spex { ...SpexBrief } manuscripts { id title kind { id name position } } }
            numbers { id title position originalSong spex { ...SpexBrief } arrangement { id } }
            arrangements { id description number { id title position spex { ...SpexBrief } } }
            versions {
                id label key { tonic mode } modulations { tonic mode } arranger
                arrangement { id number { id title position spex { ...SpexBrief } } }
            }
            textHits {
                page snippet
                file { id title canOpen role { id nameSv nameEn } instruments { ...InstrumentBrief } transposition { pitch octave } }
                version {
                    id label kind
                    manuscript { id title spex { ...SpexBrief } }
                    arrangement { id number { id title spex { ...SpexBrief } } }
                }
            }
        }
        instruments { ...InstrumentBrief }
    }
`);

const DocumentKindsQuery = graphql(`
    query DocumentKinds($includeRetired: Boolean!) {
        documentKinds(includeRetired: $includeRetired) { id name nameSv nameEn aliases position retired documentCount book }
    }
`);

const KindDocumentsQuery = graphql(`
    query KindDocuments($kindId: ID!) {
        documents(kindId: $kindId) { id title authors trashed spex { ...SpexBrief posterUrl } versions { id } }
    }
`);

const InstrumentsQuery = graphql(`
    query Instruments {
        instruments { ...InstrumentBrief abbreviations useCount taskId retired }
    }
`);

const FilterInstrumentsQuery = graphql(`
    query FilterInstruments {
        instruments { ...InstrumentBrief partCount }
    }
`);

const FileRolesQuery = graphql(`
    query FileRoles { fileRoles { id nameSv nameEn position fileCount } }
`);

const MissingQuery = graphql(`
    query Missing($filter: MissingFilter!, $categoryId: ID) {
        categories { id name spexCount }
        spexOptions: spexList(filter: {categoryId: $categoryId}) { id title year }
        missingManuscripts(filter: $filter) { ...SpexBrief manuscripts { id title } }
        missingArrangements(filter: $filter) { id act position title spex { ...SpexBrief } arrangement { id } }
    }
`);

const SpexSearchQuery = graphql(`
    query SpexSearch($filter: SpexFilter) {
        spexList(filter: $filter) { ...SpexBrief revivals { ...SpexBrief } }
    }
`);

export const getMe = cache(async () => runQuery(MeQuery, {}));
export const getHome = async () => runQuery(HomeQuery, {});
export const getBrowse = async () => runQuery(BrowseQuery, {});
export const getSpexList = async (filter: SpexFilter) => (await runQuery(SpexListQuery, { filter }))?.spexList ?? [];
export const getSpexPage = async (id: string) => (await runQuery(SpexPageQuery, { id }))?.spex ?? null;
export const getSpexArrangements = async (id: string, parts: PartFilter | null) =>
  runQuery(SpexArrangementsQuery, { id, parts });
export const getManuscript = async (id: string) => (await runQuery(ManuscriptQuery, { id }))?.manuscript ?? null;
export const getArrangement = async (id: string, parts: PartFilter | null) => runQuery(ArrangementQuery, { id, parts });
/** The number's published recordings in Spexify; none when they cannot be had, since the page works without them. */
export const getSpexifyTracks = async (numberId: string) => {
  try {
    return (await runQuery(SpexifyTracksQuery, { numberId }))?.number?.spexifyTracks ?? [];
  } catch (error) {
    if (error instanceof GraphQLRequestError) {
      return [];
    }
    throw error;
  }
};
export const getVersion = async (id: string) => (await runQuery(VersionQuery, { id }))?.version ?? null;
export const getFile = async (id: string) => (await runQuery(FileQuery, { id }))?.file ?? null;
export const getFileVersion = async (id: string) => (await runQuery(FileVersionQuery, { id }))?.version ?? null;
export const search = async (q: string, parts: PartFilter | null, key: KeyInput | null) =>
  runQuery(SearchQuery, { q, parts, key });
/** The document kinds in order; the retired ones too when asked. */
export const getDocumentKinds = cache(
  async (includeRetired: boolean) => (await runQuery(DocumentKindsQuery, { includeRetired }))?.documentKinds ?? []
);
/** The documents of a kind across every spex, by title, and FGV's own. */
export const getKindDocuments = async (kindId: string) =>
  (await runQuery(KindDocumentsQuery, { kindId }))?.documents ?? [];
export const getInstruments = cache(async () => (await runQuery(InstrumentsQuery, {}))?.instruments ?? []);
/** The instruments with how many parts the caller sees carry each, for a part filter across the archive. */
export const getFilterInstruments = cache(async () => (await runQuery(FilterInstrumentsQuery, {}))?.instruments ?? []);
export const getFileRoles = cache(async () => (await runQuery(FileRolesQuery, {}))?.fileRoles ?? []);
/** What is missing, narrowed by the filter, with the categories and the category's original spex to narrow by. */
export const getMissing = async (filter: MissingFilter) =>
  runQuery(MissingQuery, { filter, categoryId: filter.categoryId ?? null });

/**
 * Original spex whose title or year matches, each followed by its revivals, for picking a spex.
 */
export async function searchSpex(q: string) {
  const list = (await runQuery(SpexSearchQuery, { filter: { q } }))?.spexList ?? [];

  return list.flatMap(({ revivals, ...spex }) => [spex, ...revivals]);
}
