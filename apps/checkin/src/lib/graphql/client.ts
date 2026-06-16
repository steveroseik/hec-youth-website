export interface GraphqlError {
  extensions?: {
    code?: string;
  };
  message: string;
}

export interface GraphqlResponse<TData> {
  data?: TData;
  errors?: GraphqlError[];
}

interface GraphqlRequestOptions<TVariables> {
  credentials?: RequestCredentials;
  query: string;
  variables?: TVariables;
}

function getGraphqlUrl() {
  const base = process.env.NEXT_PUBLIC_API_URL;

  if (!base) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured.");
  }

  return `${base}/graphql`;
}

export async function graphqlRequest<TData, TVariables = Record<string, unknown>>({
  credentials = "omit",
  query,
  variables,
}: GraphqlRequestOptions<TVariables>): Promise<GraphqlResponse<TData>> {
  const response = await fetch(getGraphqlUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials,
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL request failed with status ${response.status}.`);
  }

  return (await response.json()) as GraphqlResponse<TData>;
}
