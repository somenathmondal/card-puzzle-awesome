import { describe, it, expect } from "vitest";
import {
  DisjointSet,
  isCorrectEdge,
  computeClusters,
  isSolved,
  withinSnapThreshold,
} from "../../src/core/cluster";
import type { GridSpec } from "../../src/core/types";

describe("DisjointSet", () => {
  it("unions and finds with transitive merging", () => {
    const ds = new DisjointSet(5);
    expect(ds.find(0)).not.toBe(ds.find(1));
    ds.union(0, 1);
    ds.union(1, 2);
    expect(ds.find(0)).toBe(ds.find(2)); // 0~1~2 transitively
    expect(ds.find(0)).not.toBe(ds.find(3));
  });
});

describe("isCorrectEdge", () => {
  const spec: GridSpec = { rows: 2, cols: 2 }; // tiles: 0=(0,0) 1=(0,1) 2=(1,0) 3=(1,1)

  it("recognises correct horizontal neighbours", () => {
    expect(isCorrectEdge(0, 1, "horizontal", spec)).toBe(true);
    expect(isCorrectEdge(2, 3, "horizontal", spec)).toBe(true);
  });
  it("recognises correct vertical neighbours", () => {
    expect(isCorrectEdge(0, 2, "vertical", spec)).toBe(true);
    expect(isCorrectEdge(1, 3, "vertical", spec)).toBe(true);
  });
  it("rejects wrong orientation / order", () => {
    expect(isCorrectEdge(1, 0, "horizontal", spec)).toBe(false); // reversed
    expect(isCorrectEdge(0, 1, "vertical", spec)).toBe(false); // wrong axis
    expect(isCorrectEdge(0, 3, "horizontal", spec)).toBe(false); // not row-neighbours
  });
});

describe("computeClusters", () => {
  const spec: GridSpec = { rows: 2, cols: 2 };

  it("a solved board is a single cluster", () => {
    const info = computeClusters([0, 1, 2, 3], spec);
    expect(info.count).toBe(1);
    expect(new Set(info.clusterId).size).toBe(1);
  });

  it("splits into the right clusters for a partial board", () => {
    // [1,0,2,3]: only cells 2&3 form a correct edge; 0 and 1 are singletons.
    const info = computeClusters([1, 0, 2, 3], spec);
    expect(info.count).toBe(3);
    expect(info.clusterId[2]).toBe(info.clusterId[3]); // 2 & 3 together
    expect(info.clusterId[0]).not.toBe(info.clusterId[1]);
    expect(info.clusterId[0]).not.toBe(info.clusterId[2]);
  });

  it("a fully scrambled board with no correct edges is all singletons", () => {
    // [3,2,1,0]: check no adjacent correct edges exist.
    const info = computeClusters([3, 2, 1, 0], spec);
    expect(info.count).toBe(4);
  });

  it("members map groups cells by representative", () => {
    const info = computeClusters([0, 1, 2, 3], spec);
    const onlyBucket = [...info.members.values()][0];
    expect(onlyBucket.sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });
});

describe("isSolved", () => {
  it("true only for the identity permutation", () => {
    expect(isSolved([0, 1, 2, 3])).toBe(true);
    expect(isSolved([1, 0, 2, 3])).toBe(false);
    expect(isSolved([0])).toBe(true);
  });
});

describe("withinSnapThreshold", () => {
  it("uses Euclidean distance against the threshold", () => {
    expect(withinSnapThreshold({ x: 0, y: 0 }, { x: 3, y: 4 }, 5)).toBe(true); // exactly 5
    expect(withinSnapThreshold({ x: 0, y: 0 }, { x: 3, y: 4 }, 4.9)).toBe(false);
    expect(withinSnapThreshold({ x: 10, y: 10 }, { x: 11, y: 10 }, 2)).toBe(true);
  });
});
