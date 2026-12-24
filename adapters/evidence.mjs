// Browser-safe, read-only contract. Caller supplies the authenticated transport.
// Never pass a session token, arbitrary URL or mutation handle to a model.
export function evidenceProvider({ read, authority, validate }) {
  return async function resolve(record, minimum = 0) {
    const r = await read(record);
    if (
      !r ||
      r.authority !== authority ||
      r.record !== record ||
      !Number.isSafeInteger(r.revision) ||
      r.revision < minimum ||
      !Number.isFinite(Date.parse(r.at)) ||
      !Array.isArray(r.provenance) ||
      !r.provenance.length ||
      !r.access ||
      !r.boundary ||
      !Array.isArray(r.checks) ||
      !validate(r)
    )
      throw Error("Unverified evidence");
    return structuredClone(r);
  };
}
export function investigator(grants, sources) {
  return async (identity, source, record) => {
    if (
      !Object.hasOwn(sources, source) ||
      !(await grants(identity, source, record))
    )
      throw Error("No access");
    const evidence = await sources[source](record);
    if (!(await grants(identity, source, record)))
      throw Error("Access withdrawn");
    return { evidence, mode: "read-only" };
  };
}
export async function coordinate(executive, read, record, propose) {
  const tools = {
    retrieve: { description: "Read assigned record", run: () => read(record) },
    explain: {
      description: "Select a verified field",
      run: async ({ deps }) => {
        const r = deps.retrieve;
        if (r.boundary !== "verified" || r.freshness !== "current")
          return { status: r.boundary, requiresReview: true };
        const options = ["revision", "authority"];
        const key = propose
          ? await propose({ options, record: r.record, boundary: r.boundary })
          : "revision";
        if (!options.includes(key)) throw Error("Invalid proposal");
        return { field: key, value: r[key], provenance: r.provenance };
      },
    },
  };
  return executive(tools, { budget: 0 })({ record }, [
    { id: "retrieve" },
    { id: "explain", needs: ["retrieve"] },
  ]);
}
