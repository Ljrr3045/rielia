import { registerHooks } from 'node:module';
import { createElement } from 'react';

let active = null;

/** Observe public ports only; every call and render still reaches the actual owner. */
export function beginProjectViewObservation() {
  if (active !== null) throw new Error('A project-view observation is already mounted');
  const observation = {
    hook: null,
    content: null,
    panel: null,
    stages: [],
    submits: [],
    closed: false,
  };
  active = observation;
  return {
    get hook() {
      return observation.hook;
    },
    get content() {
      return observation.content;
    },
    get panel() {
      return observation.panel;
    },
    stages: observation.stages,
    submits: observation.submits,
    stop() {
      if (active === observation) active = null;
      observation.closed = true;
      observation.hook = null;
      observation.content = null;
      observation.panel = null;
      observation.stages.length = 0;
      observation.submits.length = 0;
    },
  };
}

export function observeProjectTasks(actual) {
  const observation = active;
  if (observation === null) return actual;
  observation.hook = actual;
  return {
    ...actual,
    stage(...args) {
      if (!observation.closed) observation.stages.push(globalThis.structuredClone(args[0]));
      return Reflect.apply(actual.stage, actual, args);
    },
    submit(...args) {
      if (!observation.closed) observation.submits.push(args);
      return Reflect.apply(actual.submit, actual, args);
    },
  };
}

export function observeProjectContent(actual) {
  if (active !== null) active.content = actual;
  return actual;
}

export function observeProjectAccessPanel(Component, props) {
  if (active !== null) active.panel = props;
  return createElement(Component, props);
}

/** Use the existing native test module boundary, including the normal mirror resolver. */
export function registerProjectViewObservation() {
  const helper = import.meta.url;
  const originalTag = 'project-view-original';
  return registerHooks({
    resolve(specifier, context, next) {
      if (specifier.startsWith('file:')) {
        const requested = new URL(specifier);
        if (requested.searchParams.has(originalTag)) {
          requested.searchParams.delete(originalTag);
          // Resolve normally first: the unit mirror's source-escape checks still execute.
          const resolved = next(requested.href, context);
          const original = new URL(resolved.url);
          original.searchParams.set(originalTag, '1');
          return { ...resolved, url: original.href };
        }
      }
      return next(specifier, context);
    },
    load(url, context, next) {
      const location = new URL(url);
      if (location.searchParams.has(originalTag)) return next(url, context);
      const hook = /\/src\/lib\/use-project-tasks\.(?:ts|js)$/.test(location.pathname);
      const panel = /\/src\/app\/projects\/project-access\.(?:tsx|js)$/.test(location.pathname);
      const content = /\/src\/app\/projects\/use-project-content-forms\.(?:ts|js)$/.test(
        location.pathname,
      );
      if (!hook && !panel && !content) return next(url, context);
      const original = new URL(url);
      original.searchParams.set(originalTag, '1');
      const real = JSON.stringify(original.href);
      const observer = JSON.stringify(helper);
      const source = hook
        ? `import { useProjectTasks as real } from ${real};
           import { observeProjectTasks } from ${observer};
           export * from ${real};
           export function useProjectTasks(...args) { return observeProjectTasks(real(...args)); }`
        : content
          ? `import { useProjectContentForms as real } from ${real};
             import { observeProjectContent } from ${observer};
             export * from ${real};
             export function useProjectContentForms(...args) { return observeProjectContent(real(...args)); }`
          : `import { ProjectAccessPanel as Real } from ${real};
           import { observeProjectAccessPanel } from ${observer};
           export * from ${real};
           export function ProjectAccessPanel(props) { return observeProjectAccessPanel(Real, props); }`;
      return { format: 'module', source, shortCircuit: true };
    },
  });
}
