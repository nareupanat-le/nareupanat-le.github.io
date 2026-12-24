// Mathematical Logic, Stabilizer Termination Engine & Pure SVG Diagrams
// Partition Ideal Theory — Zero-Bordered Ideal Assignment Sets & WQO Stabilizer Families

// ==========================================
// 1. Core Reduction Relation (<= on F and << on finite subsets)
// ==========================================
// Rule 1: First tuple element cannot be epsilon (u_1 != e).
// Rule 2: Epsilon cannot follow '1' (if u_i = 1, then u_{i+1} != e).
// Ordering on C = {e, 0, 1}: e <_C 0 <_C 1.
let reduction_cache = new Map();

function is_reduction(alpha, beta) {
    let cache_key = alpha + ',' + beta;
    if (reduction_cache.has(cache_key)) return reduction_cache.get(cache_key);

    let m = alpha.length;
    let n = beta.length;
    if (m > n) {
        if (reduction_cache.size > 50000) reduction_cache.clear();
        reduction_cache.set(cache_key, false);
        return false;
    }

    // Integer-indexed memo: (m + 1) * (n + 1) * 3. Types: 0 = null/'e', 1 = '0', 2 = '1'
    let memo = new Int8Array((m + 1) * (n + 1) * 3);
    memo.fill(-1);

    function check(a_idx, b_idx, last_type) {
        let key = (a_idx * (n + 1) + b_idx) * 3 + last_type;
        if (memo[key] !== -1) return memo[key] === 1;

        if (b_idx === n) {
            let res = (a_idx === m);
            memo[key] = res ? 1 : 0;
            return res;
        }

        let res = false;
        // Option 1: match character under <=_C (exact match OR 0 <=_C 1)
        if (a_idx < m && (alpha[a_idx] === beta[b_idx] || (alpha[a_idx] === '0' && beta[b_idx] === '1'))) {
            let next_type = (alpha[a_idx] === '1') ? 2 : 1;
            res = res || check(a_idx + 1, b_idx + 1, next_type);
        }

        // Option 2: assign epsilon (allowed iff b_idx > 0 and previous entry != 1)
        if (!res && b_idx > 0 && last_type !== 2) {
            res = res || check(a_idx, b_idx + 1, 0);
        }

        memo[key] = res ? 1 : 0;
        return res;
    }

    let result = check(0, 0, 0);
    if (reduction_cache.size > 50000) reduction_cache.clear();
    reduction_cache.set(cache_key, result);
    return result;
}

// Set reduction preorder: A << B iff for all alpha in A, there exists beta in B s.t. alpha <= beta
function set_ll(set_A, set_B) {
    for (let alpha of set_A) {
        let found = false;
        for (let beta of set_B) {
            if (is_reduction(alpha, beta)) {
                found = true;
                break;
            }
        }
        if (!found) return false;
    }
    return true;
}

function is_antichain_words(words) {
    for (let i = 0; i < words.length; i++) {
        for (let j = i + 1; j < words.length; j++) {
            if (words[i] === words[j] || is_reduction(words[i], words[j]) || is_reduction(words[j], words[i])) {
                return false;
            }
        }
    }
    return true;
}

function is_valid_partition_antichain(blocks) {
    let all_words = [];
    for (let b of blocks) {
        for (let w of b) all_words.push(w);
    }
    let unique_set = new Set(all_words);
    if (unique_set.size !== all_words.length) return false;
    return is_antichain_words(all_words);
}

function canonical_words(words) {
    return Array.from(new Set(words)).sort();
}

function total_word_len(words) {
    let sum = 0;
    for (let w of words) sum += w.length;
    return sum;
}

function compare_set_rank(A, B) {
    let ka = A.step_k || 999;
    let kb = B.step_k || 999;
    if (ka !== kb) return ka - kb;
    let ia = (A.initial_idx !== undefined) ? A.initial_idx : 999999;
    let ib = (B.initial_idx !== undefined) ? B.initial_idx : 999999;
    if (ia !== ib) return ia - ib;
    if (A.length !== B.length) return A.length - B.length;
    let la = total_word_len(A);
    let lb = total_word_len(B);
    if (la !== lb) return la - lb;
    let ua = A.used_count || 0;
    let ub = B.used_count || 0;
    if (ua !== ub) return ua - ub;
    let ja = A.join(',');
    let jb = B.join(',');
    return ja < jb ? -1 : (ja > jb ? 1 : 0);
}

function attach_set_meta(target, src) {
    const keys = [
        'step_k', 'initial_idx', 'origin_type', 'origin_label', 'short_label',
        'node_id', 'parent_ids', 'base_parent_id', 'replacer_parent_ids', 'used_count'
    ];
    for (let k of keys) {
        if (src[k] !== undefined) target[k] = src[k];
    }
    return target;
}

// Get minimal sets under << from a collection of sets (one representative per <<-equivalence class)
function get_minimal_sets(collection_of_sets) {
    let by_key = new Map();
    for (let s of collection_of_sets) {
        let norm = attach_set_meta(canonical_words(s), s);
        let key = norm.join(',');
        if (!by_key.has(key) || compare_set_rank(norm, by_key.get(key)) < 0) {
            by_key.set(key, norm);
        }
    }

    let unique_sets = Array.from(by_key.values());
    unique_sets.sort(compare_set_rank);

    let min_sets = [];
    for (let X of unique_sets) {
        let dominated = false;
        for (let Y of min_sets) {
            if (set_ll(Y, X)) {
                dominated = true;
                break;
            }
        }
        if (dominated) continue;

        let filtered = [];
        for (let Y of min_sets) {
            if (!(set_ll(X, Y) && !set_ll(Y, X))) {
                filtered.push(Y);
            }
        }
        filtered.push(X);
        min_sets = filtered;
    }
    return min_sets;
}

function compare_cand_rank(A, B) {
    if (A.words.length !== B.words.length) return A.words.length - B.words.length;
    let la = total_word_len(A.words);
    let lb = total_word_len(B.words);
    if (la !== lb) return la - lb;
    if (A.usedIdx.size !== B.usedIdx.size) return A.usedIdx.size - B.usedIdx.size;
    let ja = A.words.join(',');
    let jb = B.words.join(',');
    return ja < jb ? -1 : (ja > jb ? 1 : 0);
}

function min_ll_candidates(cands) {
    let by_key = new Map();
    for (let c of cands) {
        let key = c.words.join(',');
        if (!by_key.has(key) || compare_cand_rank(c, by_key.get(key)) < 0) {
            by_key.set(key, c);
        }
    }
    let unique = Array.from(by_key.values());
    unique.sort(compare_cand_rank);

    let mins = [];
    for (let X of unique) {
        let dominated = false;
        for (let Y of mins) {
            if (set_ll(Y.words, X.words)) {
                dominated = true;
                break;
            }
        }
        if (dominated) continue;

        let filtered = [];
        for (let Y of mins) {
            if (!(set_ll(X.words, Y.words) && !set_ll(Y.words, X.words))) {
                filtered.push(Y);
            }
        }
        filtered.push(X);
        mins = filtered;
    }
    return mins;
}

// Exact prefix-pruned min_ll(rep^r(alpha, Y_list)).
function min_rep_r_word(alpha, Y_list, max_candidates = 6000) {
    let cur = [{ words: [''], usedIdx: new Set() }];
    let choices_1 = [{ words: ['1'], replIdx: -1 }];
    for (let idx = 0; idx < Y_list.length; idx++) {
        choices_1.push({ words: Y_list[idx], replIdx: idx });
    }

    for (let p = 0; p < alpha.length; p++) {
        let ch = alpha[p];
        if (ch === '0') {
            for (let item of cur) {
                item.words = item.words.map(w => w + '0');
            }
        } else {
            let nxt = [];
            for (let item of cur) {
                for (let choice of choices_1) {
                    let prodSet = new Set();
                    for (let pre of item.words) {
                        for (let suf of choice.words) {
                            prodSet.add(pre + suf);
                        }
                    }
                    let used = new Set(item.usedIdx);
                    if (choice.replIdx >= 0) used.add(choice.replIdx);
                    nxt.push({ words: Array.from(prodSet).sort(), usedIdx: used });
                    if (nxt.length > max_candidates) {
                        throw new Error(`Combinatorial limit exceeded while computing rep^r(${alpha}, Y) (>${max_candidates} intermediate sets). Try shorter words or fewer 1s.`);
                    }
                }
            }
            cur = min_ll_candidates(nxt);
        }
    }
    return cur;
}

// Exact pruned RepSet(A, Y_list), pruning any partial union reduced by reducers_to_prune.
function compute_pruned_repset(A, Y_list, reducers_to_prune = null, options = {}) {
    let maxAbsorbed = options.maxAbsorbed || 0;
    let maxIntermediate = options.maxIntermediate || 6000;
    let wordsA = canonical_words(A);
    let wordReps = wordsA.map(alpha => min_rep_r_word(alpha, Y_list, maxIntermediate));

    let cur = [{ words: [], usedIdx: new Set() }];
    let absorbed_samples = [];
    let absorbed_keys = new Set();
    let pruned_count = 0;
    let twin_count = 0;

    for (let wi = 0; wi < wordReps.length; wi++) {
        let reps = wordReps[wi];
        let remainingFixed = wordsA.slice(wi + 1);
        let nxt = [];
        for (let U of cur) {
            for (let S of reps) {
                let merged = canonical_words([...U.words, ...S.words]);
                let used = new Set(U.usedIdx);
                for (let idx of S.usedIdx) used.add(idx);

                let reducer = null;
                if (reducers_to_prune) {
                    for (let T of reducers_to_prune) {
                        if (set_ll(T, merged)) {
                            reducer = T;
                            break;
                        }
                    }
                }

                if (reducer) {
                    pruned_count++;
                    if (used.size > 0) {
                        let fullWords = remainingFixed.length > 0
                            ? canonical_words([...merged, ...remainingFixed])
                            : merged;
                        let fkey = fullWords.join(',');
                        let rkey = canonical_words(reducer).join(',');
                        if (fkey !== rkey && set_ll(fullWords, reducer)) {
                            twin_count++;
                        }
                        if (absorbed_samples.length < maxAbsorbed && !absorbed_keys.has(fkey)) {
                            absorbed_keys.add(fkey);
                            absorbed_samples.push({
                                words: fullWords,
                                usedIdx: used,
                                absorbedBy: reducer
                            });
                        }
                    }
                    continue;
                }

                nxt.push({ words: merged, usedIdx: used });
                if (nxt.length > maxIntermediate) {
                    throw new Error(`Combinatorial limit exceeded while computing RepSet (>${maxIntermediate} unreduced sets). Try shorter words or fewer 1s.`);
                }
            }
        }
        if (nxt.length === 0) {
            return { survivors: [], absorbed_samples, pruned_count, twin_count };
        }
        cur = min_ll_candidates(nxt);
    }

    return { survivors: cur, absorbed_samples, pruned_count, twin_count };
}

// ==========================================
// 2. Zero-Bordered Ideal Assignment Set Verification
// ==========================================
function verify_zero_bordered(P) {
    let blocks_info = [];
    let all_singleton = true;
    let all_zero_bordered = true;

    for (let i = 0; i < P.length; i++) {
        let block = P[i];
        let is_singleton = (block.length === 1);
        if (!is_singleton) all_singleton = false;

        let words_info = block.map(w => {
            let lm = w[0];
            let rm = w[w.length - 1];
            let zb = (lm === '0' && rm === '0');
            return { word: w, lm, rm, zero_bordered: zb };
        });

        let violating_words = is_singleton ? [] : words_info.filter(wi => !wi.zero_bordered);
        let passed = is_singleton || (violating_words.length === 0);
        if (!passed) all_zero_bordered = false;

        blocks_info.push({
            index: i + 1,
            words: block,
            size: block.length,
            is_singleton,
            words_info,
            violating_words,
            passed
        });
    }

    // 4 mathematical generator validity regimes:
    // - 'identity': all blocks singletons -> exact on all ve-semigroups (and vacuously zero-bordered)
    // - 'zero_bordered': has non-singleton blocks, all zero-bordered -> exact on all distributive le-semigroups
    // - 'single_block': |P| = 1, non-zero-bordered -> exact on all le-semigroups (1-block trivial partition)
    // - 'non_zero_bordered': |P| >= 2, fails zero-bordered -> stabilizer finite (WQO), generator not guaranteed
    let regime;
    if (all_singleton) {
        regime = 'identity';
    } else if (all_zero_bordered) {
        regime = 'zero_bordered';
    } else if (P.length === 1) {
        regime = 'single_block';
    } else {
        regime = 'non_zero_bordered';
    }

    return {
        is_zero_bordered: all_zero_bordered,
        is_identity: all_singleton,
        is_single_block: P.length === 1,
        regime,
        formula_guaranteed: regime !== 'non_zero_bordered',
        blocks: blocks_info,
        failed_blocks: blocks_info.filter(b => !b.passed)
    };
}

// ==========================================
// 3. Stabilizer Family & Termination Analysis Engine
// ==========================================
function compute_stabilizer_family(P) {
    reduction_cache.clear();
    current_checked_log = [];

    for (let i = 0; i < P.length; i++) {
        P[i] = canonical_words(P[i]);
    }

    let is_identity = P.every(b => b.length === 1);
    let steps_trace = [];

    // Single-block fast path: Gamma_1 << Z for every Z in RepSet(Gamma_1, {Gamma_1}), so k* = 1.
    if (P.length === 1) {
        P[0].step_k = 1;
        P[0].initial_idx = 0;
        P[0].origin_type = 'initial';
        P[0].origin_label = '\\Gamma_1';
        P[0].short_label = '\\Gamma_1';
        P[0].node_id = 'G1';
        P[0].parent_ids = [];
        P[0].base_parent_id = null;
        P[0].replacer_parent_ids = [];
        P[0].used_count = 0;
        current_checked_log.push({
            label: '\\Gamma_1',
            type: 'Initial Block',
            words: P[0],
            step_k: 1,
            survived: true,
            absorbed_by: 'None',
            node_id: 'G1',
            parent_ids: [],
            base_parent_id: null,
            replacer_parent_ids: []
        });
        steps_trace.push({
            step_k: 1,
            kind: 'step',
            title: 'Step 1 (Initial)',
            size: 1,
            added: 0,
            absorbed: 0,
            detail: 'Single block \\(\\Gamma_1\\); no cross-block concatenations.'
        });
        steps_trace.push({
            step_k: 2,
            kind: 'verify',
            title: 'Termination Check',
            certified: true,
            escaped: 0,
            detail: 'Every set in \\(\\operatorname{RepSet}(\\Gamma_1, \\{\\Gamma_1\\})\\) is reduced by \\(\\Gamma_1\\).'
        });

        let E = [...P];
        return {
            E,
            meta: {
                terminated: true,
                k_star: 1,
                steps: steps_trace,
                step_snapshots: [{ step_k: 1, sets: E.slice() }],
                is_identity,
                all_E_antichains: true,
                strict_equality_guaranteed: true,
                strict_equality_reason: 'Single-block partition: every replacement of \\(\\Gamma_1\\) by itself is reduced by \\(\\Gamma_1\\).',
                twins_detected: 0
            }
        };
    }

    for (let i = 0; i < P.length; i++) {
        let block = P[i];
        block.step_k = 1;
        block.initial_idx = i;
        block.origin_type = 'initial';
        block.origin_label = `\\Gamma_{${i + 1}}`;
        block.short_label = `\\Gamma_{${i + 1}}`;
        block.node_id = `G${i + 1}`;
        block.parent_ids = [];
        block.base_parent_id = null;
        block.replacer_parent_ids = [];
        block.used_count = 0;
        current_checked_log.push({
            label: `\\Gamma_{${i + 1}}`,
            type: 'Initial Block',
            words: block,
            step_k: 1,
            survived: true,
            absorbed_by: 'None',
            node_id: `G${i + 1}`,
            parent_ids: [],
            base_parent_id: null,
            replacer_parent_ids: []
        });
    }

    let current_collection = [...P];
    let concat_survived = 0;
    let concat_absorbed = 0;
    let concat_checked = 0;

    // Step k = 1: R^(1)(P) = P U U_{i != j} C(Gamma_i, Gamma_j)
    for (let i = 0; i < P.length; i++) {
        for (let j = 0; j < P.length; j++) {
            if (i === j) continue;
            concat_checked++;
            let concats = [];
            for (let w1 of P[i]) {
                for (let w2 of P[j]) {
                    concats.push(w1 + w2);
                }
            }
            let C_ij = canonical_words(concats);
            let reducer_label = null;
            for (let k = 0; k < P.length; k++) {
                if (set_ll(P[k], C_ij)) {
                    reducer_label = `\\Gamma_{${k + 1}}`;
                    break;
                }
            }
            if (C_ij.length > 0) {
                C_ij.node_id = `C_${i + 1}_${j + 1}`;
                C_ij.parent_ids = [`G${i + 1}`, `G${j + 1}`];
                C_ij.base_parent_id = `G${i + 1}`;
                C_ij.replacer_parent_ids = [`G${j + 1}`];
                current_checked_log.push({
                    label: `\\Gamma_{${i + 1}} \\cdot \\Gamma_{${j + 1}}`,
                    type: 'Concatenation',
                    words: C_ij,
                    step_k: 1,
                    survived: !reducer_label,
                    absorbed_by: reducer_label || 'None',
                    node_id: C_ij.node_id,
                    parent_ids: C_ij.parent_ids,
                    base_parent_id: C_ij.base_parent_id,
                    replacer_parent_ids: C_ij.replacer_parent_ids
                });
            }
            if (!reducer_label && C_ij.length > 0) {
                C_ij.step_k = 1;
                C_ij.origin_type = 'concatenation';
                C_ij.origin_label = `\\Gamma_{${i + 1}} \\cdot \\Gamma_{${j + 1}}`;
                C_ij.short_label = `\\Gamma_{${i + 1}}\\Gamma_{${j + 1}}`;
                C_ij.used_count = 0;
                current_collection.push(C_ij);
                concat_survived++;
            } else {
                concat_absorbed++;
            }
        }
    }

    current_collection = get_minimal_sets(current_collection);
    let step_snapshots = [{ step_k: 1, sets: current_collection.slice() }];

    steps_trace.push({
        step_k: 1,
        kind: 'step',
        title: 'Step 1 (Init & Concat)',
        size: current_collection.length,
        added: concat_survived,
        absorbed: concat_absorbed,
        detail: `${P.length} initial block${P.length > 1 ? 's' : ''}, ${concat_survived}/${concat_checked} concat${concat_checked > 1 ? 's' : ''} survived \\(\\Rightarrow |\\mathbb{E}_1| = ${current_collection.length}\\).`
    });

    // Step k >= 2: exact RepSet(A, E_{k-1}) iteration until termination criterion holds
    let repCounter = 0;
    let absCounter = 0;
    const MAX_ABSORBED_LOG = 30;
    const MAX_STEPS = 15;

    let terminated = false;
    let k_star = 1;
    let total_twins = 0;

    for (let step_k = 2; step_k <= MAX_STEPS; step_k++) {
        let new_sets = [];
        let seen_step_keys = new Set();
        let step_pruned = 0;
        let step_twins = 0;

        for (let i = 0; i < current_collection.length; i++) {
            let A = current_collection[i];
            let A_short = A.short_label || A.origin_label || `S_{${i + 1}}`;
            let A_node = A.node_id || `S${i + 1}`;

            let remainingAbsQuota = Math.max(0, Math.min(3, MAX_ABSORBED_LOG - absCounter));
            let res = compute_pruned_repset(A, current_collection, current_collection, {
                maxAbsorbed: remainingAbsQuota
            });
            step_pruned += res.pruned_count;
            step_twins += res.twin_count;

            for (let cand of res.survivors) {
                let ckey = cand.words.join(',');
                if (seen_step_keys.has(ckey)) continue;
                seen_step_keys.add(ckey);

                let usedIndices = Array.from(cand.usedIdx).sort((a, b) => a - b);
                let usedBlocks = usedIndices.map(idx => current_collection[idx]);
                let replLabels = usedBlocks.map((b, bi) => b.short_label || b.origin_label || `S_{${usedIndices[bi] + 1}}`);
                let replacerNodeIds = Array.from(new Set(usedBlocks.map((b, bi) => b.node_id || `S${usedIndices[bi] + 1}`))).filter(id => id !== A_node);
                let parentIds = Array.from(new Set([A_node, ...replacerNodeIds]));

                repCounter++;
                let Z = cand.words.slice();
                Z.step_k = step_k;
                Z.origin_type = 'replacement';
                Z.origin_label = `\\operatorname{RepSet}(${A_short}, \\{${replLabels.join(', ')}\\})`;
                Z.short_label = `R^{(${step_k})}_{${repCounter}}`;
                Z.node_id = `R_k${step_k}_${repCounter}`;
                Z.parent_ids = parentIds;
                Z.base_parent_id = A_node;
                Z.replacer_parent_ids = replacerNodeIds;
                Z.used_count = cand.usedIdx.size;
                new_sets.push(Z);
            }

            for (let abs of res.absorbed_samples) {
                if (absCounter >= MAX_ABSORBED_LOG) break;
                absCounter++;
                let usedIndices = Array.from(abs.usedIdx).sort((a, b) => a - b);
                let usedBlocks = usedIndices.map(idx => current_collection[idx]);
                let replLabels = usedBlocks.map((b, bi) => b.short_label || b.origin_label || `S_{${usedIndices[bi] + 1}}`);
                let replacerNodeIds = Array.from(new Set(usedBlocks.map((b, bi) => b.node_id || `S${usedIndices[bi] + 1}`))).filter(id => id !== A_node);
                let parentIds = Array.from(new Set([A_node, ...replacerNodeIds]));
                let reducerLabel = abs.absorbedBy ? (abs.absorbedBy.short_label || abs.absorbedBy.origin_label || '\\mathbb{E}') : '\\mathbb{E}';

                current_checked_log.push({
                    label: `\\operatorname{RepSet}(${A_short}, \\{${replLabels.join(', ')}\\})`,
                    type: 'Replacement',
                    words: abs.words,
                    step_k: step_k,
                    survived: false,
                    absorbed_by: reducerLabel,
                    node_id: `Abs_k${step_k}_${absCounter}`,
                    parent_ids: parentIds,
                    base_parent_id: A_node,
                    replacer_parent_ids: replacerNodeIds
                });
            }
        }

        total_twins += step_twins;

        // Termination Criterion satisfied at k* = step_k - 1:
        // Every Z in RepSet(A, E_{k*}) (for all A in E_{k*}) is reduced by some U in E_{k*}.
        if (new_sets.length === 0) {
            terminated = true;
            k_star = step_k - 1;
            steps_trace.push({
                step_k: step_k,
                kind: 'verify',
                title: `Certified at k* = ${k_star}`,
                certified: true,
                escaped: 0,
                pruned_checked: step_pruned,
                detail: `All \\(\\operatorname{RepSet}(A, \\mathbb{E}_{${k_star}})\\) sets reduced by \\(\\mathbb{E}_{${k_star}}\\) (0 escaped).`
            });
            break;
        }

        let prevKeys = new Set(current_collection.map(s => s.join(',')));
        let next_collection = get_minimal_sets([...current_collection, ...new_sets]);
        let nextKeys = new Set(next_collection.map(s => s.join(',')));

        let absorbed_prev_count = 0;
        for (let pk of prevKeys) {
            if (!nextKeys.has(pk)) absorbed_prev_count++;
        }
        let added_survivors = 0;
        for (let Z of new_sets) {
            let zkey = Z.join(',');
            let survivedNow = nextKeys.has(zkey);
            if (survivedNow) added_survivors++;
            let reducerLabel = null;
            if (!survivedNow) {
                for (let ms_idx = 0; ms_idx < next_collection.length; ms_idx++) {
                    if (set_ll(next_collection[ms_idx], Z)) {
                        reducerLabel = next_collection[ms_idx].short_label || next_collection[ms_idx].origin_label || `S_{${ms_idx + 1}}`;
                        break;
                    }
                }
            }
            current_checked_log.push({
                label: Z.origin_label,
                type: 'Replacement',
                words: Z,
                step_k: step_k,
                survived: survivedNow,
                absorbed_by: reducerLabel || 'None',
                node_id: Z.node_id,
                parent_ids: Z.parent_ids,
                base_parent_id: Z.base_parent_id,
                replacer_parent_ids: Z.replacer_parent_ids
            });
        }

        steps_trace.push({
            step_k: step_k,
            kind: 'step',
            title: `Step ${step_k} (RepSet)`,
            size: next_collection.length,
            added: added_survivors,
            absorbed: absorbed_prev_count,
            detail: `+${added_survivors} new minimal set${added_survivors !== 1 ? 's' : ''}${absorbed_prev_count > 0 ? `, −${absorbed_prev_count} absorbed` : ''} \\(\\Rightarrow |\\mathbb{E}_{${step_k}}| = ${next_collection.length}\\).`
        });

        let same = (next_collection.length === current_collection.length);
        if (same) {
            for (let s of next_collection) {
                if (!prevKeys.has(s.join(','))) {
                    same = false;
                    break;
                }
            }
        }
        current_collection = next_collection;
        k_star = step_k;
        if (!same) {
            step_snapshots.push({ step_k: step_k, sets: current_collection.slice() });
        }
        if (same) {
            terminated = true;
            steps_trace.push({
                step_k: step_k,
                kind: 'verify',
                title: `Stabilized at k* = ${k_star}`,
                certified: true,
                escaped: 0,
                detail: `\\(\\mathbb{E}_{${step_k}} = \\mathbb{E}_{${step_k - 1}}\\) with no new minimal classes.`
            });
            break;
        }
    }

    if (!terminated) {
        steps_trace.push({
            step_k: MAX_STEPS,
            kind: 'limit',
            title: 'Step Limit Reached',
            certified: false,
            detail: `Reached limit (${MAX_STEPS} steps) before termination could be certified.`
        });
    }

    // Reconcile final survived/absorbed_by status across the entire log against final E
    let finalKeys = new Set(current_collection.map(s => s.join(',')));
    for (let entry of current_checked_log) {
        let ekey = canonical_words(entry.words).join(',');
        if (finalKeys.has(ekey)) {
            entry.survived = true;
            entry.absorbed_by = 'None';
        } else {
            entry.survived = false;
            let reducerLabel = null;
            for (let idx = 0; idx < current_collection.length; idx++) {
                if (set_ll(current_collection[idx], entry.words)) {
                    reducerLabel = current_collection[idx].origin_type === 'initial'
                        ? current_collection[idx].origin_label
                        : `S_{${idx + 1}}`;
                    break;
                }
            }
            entry.absorbed_by = reducerLabel || '\\mathbb{E}';
        }
    }

    let all_E_antichains = current_collection.every(S => is_antichain_words(S));
    let strict_equality_guaranteed = terminated && is_identity;
    let strict_equality_reason;
    if (!terminated) {
        strict_equality_reason = 'Termination not yet certified within step limit.';
    } else if (is_identity) {
        strict_equality_reason = `Identity ideal assignment set: every set in \\(\\mathcal{R}(\\mathcal{P})\\) is a singleton antichain, so \\(\\mathbb{E}(\\mathcal{P}) = \\mathbb{E}_{${k_star}}(\\mathcal{P})\\) holds strictly.`;
    } else if (total_twins === 0 && all_E_antichains) {
        strict_equality_reason = `All sets in \\(\\mathbb{E}_{${k_star}}(\\mathcal{P})\\) are antichains and no distinct \\(\\ll\\)-equivalent twin was encountered; both \\(\\bigvee_{B \\in \\mathbb{E}} = \\bigvee_{B \\in \\mathbb{E}_{${k_star}}}\\) and minimal representatives are certified.`;
    } else {
        strict_equality_reason = `Termination certifies exact join equality \\(\\bigvee_{B \\in \\mathbb{E}(\\mathcal{P})} \\bigwedge_{\\omega \\in B} \\overline{\\omega}(a) = \\bigvee_{B \\in \\mathbb{E}_{${k_star}}(\\mathcal{P})} \\bigwedge_{\\omega \\in B} \\overline{\\omega}(a)\\) up to \\(\\ll\\)-equivalence.`;
    }

    return {
        E: current_collection,
        meta: {
            terminated,
            k_star,
            steps: steps_trace,
            step_snapshots,
            is_identity,
            all_E_antichains,
            strict_equality_guaranteed,
            strict_equality_reason,
            twins_detected: total_twins
        }
    };
}

// Convert word valuation \overline{\omega}(a): 0 -> e, 1 -> a, with safe LaTeX braces for exponents >= 10
function word_valuation_latex(w) {
    let tokens = [];
    let i = 0;
    while (i < w.length) {
        let ch = w[i];
        let count = 0;
        while (i < w.length && w[i] === ch) {
            count++;
            i++;
        }
        let sym = ch === '0' ? 'e' : 'a';
        if (count === 1) {
            tokens.push(sym);
        } else if (count < 10) {
            tokens.push(`${sym}^${count}`);
        } else {
            tokens.push(`${sym}^{${count}}`);
        }
    }
    return tokens.join('');
}

// ==========================================
// 4. Fast Word Pool & Direct Zero-Bordered Hunter
// ==========================================
function generate_all_full_words(min_len, max_len) {
    let words = [];
    function build(current, len) {
        if (current.length === len) {
            if (current.includes('0') && current.includes('1')) words.push(current);
            return;
        }
        build(current + '0', len);
        build(current + '1', len);
    }
    for (let l = min_len; l <= max_len; l++) {
        build('0', l);
        build('1', l);
    }
    return words;
}

function shuffle_array(arr) {
    let shuffled = [...arr];
    for (let i = shuffled.length - 1; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function count_ones(w) {
    let c = 0;
    for (let ch of w) if (ch === '1') c++;
    return c;
}

function generate_incomparable_pool(count) {
    for (let attempt = 0; attempt < 50; attempt++) {
        let min_len = 4 + Math.floor(Math.random() * 2);
        let max_len = min_len + 2;
        let all_words = shuffle_array(
            generate_all_full_words(min_len, max_len).filter(w => {
                let ones = count_ones(w);
                return ones >= 1 && ones <= 2;
            })
        );
        let pool = [];
        for (let w of all_words) {
            if (pool.every(ex => !is_reduction(w, ex) && !is_reduction(ex, w))) {
                pool.push(w);
                if (pool.length === count) return pool;
            }
        }
    }
    let L = Math.max(6, count);
    let M = (count <= 6) ? 1 : 2;
    let all_L = shuffle_array(generate_all_full_words(L, L).filter(w => count_ones(w) === M));
    return all_L.slice(0, count);
}

// Direct constructor for Zero-Bordered Ideal Assignment Sets (instant, no timeout!)
function hunt_zero_bordered(num_blocks, options = {}) {
    let errorMsg = document.getElementById('error-msg');
    if (errorMsg) errorMsg.style.display = 'none';

    let zb_candidates = generate_all_full_words(4, 7).filter(w => {
        if (w[0] !== '0' || w[w.length - 1] !== '0') return false;
        let ones = count_ones(w);
        return ones >= 1 && ones <= 2;
    });
    let any_candidates = generate_all_full_words(3, 6).filter(w => {
        let ones = count_ones(w);
        return ones >= 1 && ones <= 2;
    });

    for (let attempt = 0; attempt < 120; attempt++) {
        let block_sizes = [];
        let multi_target = options.require_rich ? Math.min(num_blocks, 2) : 1;
        for (let i = 0; i < num_blocks; i++) {
            if (i < multi_target) {
                block_sizes.push(2);
            } else {
                block_sizes.push(options.require_rich && Math.random() < 0.35 ? 2 : 1);
            }
        }
        block_sizes = shuffle_array(block_sizes);

        let zb_pool = shuffle_array(zb_candidates);
        let any_pool = shuffle_array(any_candidates);
        let chosen = [];
        let P_test = [];
        let ok = true;

        // Fill non-singleton blocks first with 0...0 words
        for (let size of block_sizes) {
            if (size >= 2) {
                let block = [];
                for (let w of zb_pool) {
                    if (chosen.every(ex => !is_reduction(w, ex) && !is_reduction(ex, w))) {
                        block.push(w);
                        chosen.push(w);
                        if (block.length === size) break;
                    }
                }
                if (block.length < size) { ok = false; break; }
                P_test.push(block);
            } else {
                P_test.push(null);
            }
        }
        if (!ok) continue;

        // Fill singleton blocks with general full words (preferring varied borders for rich behavior)
        for (let idx = 0; idx < P_test.length; idx++) {
            if (P_test[idx] !== null) continue;
            let picked = null;
            for (let w of any_pool) {
                if (chosen.every(ex => !is_reduction(w, ex) && !is_reduction(ex, w))) {
                    picked = w;
                    chosen.push(w);
                    break;
                }
            }
            if (!picked) { ok = false; break; }
            P_test[idx] = [picked];
        }
        if (!ok) continue;

        if (is_valid_partition_antichain(P_test) && verify_zero_bordered(P_test).is_zero_bordered) {
            load_blocks_to_ui(P_test);
            runComputeWithSpinner();
            return true;
        }
    }

    // Certified zero-bordered fallbacks
    if (num_blocks === 2) {
        load_blocks_to_ui([['0100', '0010'], ['101']]);
    } else if (num_blocks === 3) {
        load_blocks_to_ui([['010100', '001010'], ['011000', '000110'], ['1001']]);
    } else if (num_blocks === 4) {
        load_blocks_to_ui([['010100', '001010'], ['011000', '000110'], ['10001'], ['00001']]);
    } else {
        load_blocks_to_ui([['0100', '0010']]);
    }
    runComputeWithSpinner();
    return false;
}

// ==========================================
// 5. UI State, Keyboard Navigation & Live Block Validation
// ==========================================
let blocksContainer = document.getElementById('blocks-container');
let blockCount = 0;
let current_P = [];
let current_E = [];
let current_stabilizer_meta = null;
let current_formula_summands = [];
let current_checked_log = [];
let current_zb_result = null;

let typesetQueue = Promise.resolve();
function safeTypeset(elements = null) {
    if (!window.MathJax) return;
    typesetQueue = typesetQueue.then(() => {
        let targets = elements ? (Array.isArray(elements) ? elements : [elements]) : null;
        return targets ? MathJax.typesetPromise(targets) : MathJax.typesetPromise();
    }).catch(err => console.warn('MathJax error:', err));
}

function updateRowLivePill(row) {
    let input = row.querySelector('.block-input');
    let pill = row.querySelector('.block-live-pill');
    if (!input || !pill) return;

    let raw = input.value.trim();
    if (!raw) {
        pill.className = 'block-live-pill';
        pill.textContent = 'Empty';
        return;
    }
    let words = raw.split(',').map(w => w.trim()).filter(Boolean);
    if (words.length === 0) {
        pill.className = 'block-live-pill';
        pill.textContent = 'Empty';
        return;
    }
    for (let w of words) {
        if (!/^[01]+$/.test(w) || !w.includes('0') || !w.includes('1')) {
            pill.className = 'block-live-pill warn';
            pill.textContent = 'Invalid word';
            return;
        }
    }
    let uniq = Array.from(new Set(words));
    if (uniq.length === 1) {
        pill.className = 'block-live-pill singleton';
        pill.textContent = 'Singleton';
    } else {
        let allZB = uniq.every(w => w[0] === '0' && w[w.length - 1] === '0');
        if (allZB) {
            pill.className = 'block-live-pill ok';
            pill.textContent = `${uniq.length} words · 0…0 ✓`;
        } else {
            pill.className = 'block-live-pill warn';
            pill.textContent = `${uniq.length} words · Border ≠ 0`;
        }
    }
}

function addBlockRow(initialWords = '', skipTypeset = false) {
    blockCount++;
    let row = document.createElement('div');
    row.className = 'block-row';
    row.innerHTML = `
        <span class="block-label">\\(\\Gamma_{${blockCount}}\\):</span>
        <input type="text" class="block-input" value="${initialWords}" placeholder="e.g. 0100, 0010">
        <span class="block-live-pill"></span>
        <button class="btn-copy-block" type="button" tabindex="-1" title="Copy words in this block" style="border: 1px solid var(--glass-border);width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:0.95rem;flex-shrink:0;background:#ffffff;">📋</button>
        <button class="btn-remove-block" type="button" tabindex="-1" title="Remove Block">&times;</button>
    `;
    blocksContainer.appendChild(row);

    let inputField = row.querySelector('.block-input');
    updateRowLivePill(row);

    inputField.addEventListener('input', () => updateRowLivePill(row));

    inputField.addEventListener('focus', () => {
        inputField.select();
    });

    // Enter -> Compute immediately; Tab / Shift+Tab -> Jump directly between block inputs
    inputField.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            runComputeWithSpinner();
            return;
        }
        if (e.key === 'Tab') {
            let allInputs = Array.from(blocksContainer.querySelectorAll('.block-input'));
            let curIdx = allInputs.indexOf(inputField);
            if (!e.shiftKey && curIdx >= 0 && curIdx < allInputs.length - 1) {
                e.preventDefault();
                allInputs[curIdx + 1].focus();
                return;
            }
            if (e.shiftKey && curIdx > 0) {
                e.preventDefault();
                allInputs[curIdx - 1].focus();
                return;
            }
        }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
            if (inputField.selectionStart === inputField.selectionEnd) {
                navigator.clipboard.writeText(inputField.value);
                let origBg = inputField.style.backgroundColor;
                inputField.style.backgroundColor = 'rgba(21, 128, 61, 0.14)';
                setTimeout(() => { inputField.style.backgroundColor = origBg; }, 280);
            }
        }
    });

    let copyBtn = row.querySelector('.btn-copy-block');
    copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(inputField.value);
        copyBtn.innerHTML = '✅';
        setTimeout(() => { copyBtn.innerHTML = '📋'; }, 900);
    });

    row.querySelector('.btn-remove-block').addEventListener('click', () => {
        if (blocksContainer.children.length > 1) {
            row.remove();
            reindexBlocks();
        } else {
            alert('At least one partition block is required.');
        }
    });

    if (!skipTypeset) safeTypeset([row]);
}

function reindexBlocks(skipTypeset = false) {
    let rows = blocksContainer.querySelectorAll('.block-row');
    blockCount = 0;
    rows.forEach(row => {
        blockCount++;
        row.querySelector('.block-label').innerHTML = `\\(\\Gamma_{${blockCount}}\\):`;
    });
    if (!skipTypeset) safeTypeset([blocksContainer]);
}

function randomizeBlocks(num_blocks) {
    let block_sizes = [];
    let total_words = 0;
    for (let i = 0; i < num_blocks; i++) {
        let size = (num_blocks === 1) ? 2 : (Math.random() < 0.4 ? 2 : 1);
        block_sizes.push(size);
        total_words += size;
    }
    let pool = generate_incomparable_pool(total_words);
    let word_idx = 0;
    let blocks = [];
    for (let i = 0; i < num_blocks; i++) {
        let size = block_sizes[i];
        let words = [];
        for (let j = 0; j < size; j++) words.push(pool[word_idx++]);
        blocks.push(words);
    }
    load_blocks_to_ui(blocks);
    runComputeWithSpinner();
}

function load_blocks_to_ui(blocks) {
    blocksContainer.innerHTML = '';
    blockCount = 0;
    for (let b of blocks) {
        let val = Array.isArray(b) ? b.join(', ') : b;
        addBlockRow(val, true);
    }
    reindexBlocks(true);
    safeTypeset([blocksContainer]);
}

// ==========================================
// 6. Preset, Hunter & Export Handlers (null-safe bindings)
// ==========================================
function bindClick(id, handler) {
    let el = document.getElementById(id);
    if (el) el.addEventListener('click', handler);
}

bindClick('btn-preset-twosided', () => {
    load_blocks_to_ui([['10'], ['01']]);
    runComputeWithSpinner();
});

bindClick('btn-preset-quasi', () => {
    load_blocks_to_ui([['10', '01']]);
    runComputeWithSpinner();
});

bindClick('btn-preset-ex1', () => {
    load_blocks_to_ui([['0100', '0010'], ['101']]);
    runComputeWithSpinner();
});

bindClick('btn-preset-ex2', () => {
    load_blocks_to_ui([['010100', '001010'], ['011000', '000110'], ['1001']]);
    runComputeWithSpinner();
});

bindClick('btn-preset-rich3', () => {
    load_blocks_to_ui([['0001010', '01100'], ['0000001'], ['1010000']]);
    runComputeWithSpinner();
});

bindClick('btn-preset-nonzb', () => {
    load_blocks_to_ui([['01000', '0001'], ['000010', '00110']]);
    runComputeWithSpinner();
});

bindClick('btn-hunt-zb-2', () => hunt_zero_bordered(2));
bindClick('btn-hunt-zb-3', () => hunt_zero_bordered(3));
bindClick('btn-hunt-zb-4', () => hunt_zero_bordered(4));
bindClick('btn-hunt-rich-zb', () => hunt_zero_bordered(3, { require_rich: true }));
bindClick('btn-random-antichain', () => randomizeBlocks(Math.random() < 0.5 ? 2 : 3));

bindClick('btn-add-block', () => {
    addBlockRow('');
    let inputs = blocksContainer.querySelectorAll('.block-input');
    if (inputs.length > 0) inputs[inputs.length - 1].focus();
});

bindClick('btn-copy-formula', (e) => {
    if (!current_formula_summands.length) return;
    let formula_latex = `\\langle a \\rangle_{\\mathcal{P}} = ${current_formula_summands.join(' \\vee ')}`;
    navigator.clipboard.writeText(formula_latex);
    let btn = e.currentTarget;
    let oldText = btn.innerHTML;
    btn.innerHTML = '✅ Copied Formula!';
    setTimeout(() => { btn.innerHTML = oldText; }, 1600);
});

bindClick('btn-export-latex', (e) => {
    if (!current_P.length || !current_E.length || !current_zb_result) return;
    let P_latex = current_P.map((b, i) => `\\Gamma_${i + 1} = \\{ ${b.join(', ')} \\}`).join(',\\quad ');
    let E_latex = current_E.map((set, idx) => {
        let originNote = set.origin_label ? ` & (\\text{from } ${set.origin_label})` : '';
        return `    S_${idx + 1} &= \\{ ${set.join(', ')} \\}${originNote}`;
    }).join(' \\\\\n');
    let formula_latex = `\\langle a \\rangle_{\\mathcal{P}} = ${current_formula_summands.join(' \\vee ')}`;

    let scope_note, structure_name;
    if (current_zb_result.regime === 'identity') {
        scope_note = `Since every block of $\\mathcal{P}$ is a singleton, $\\mathcal{P}$ is an identity ideal assignment set (and vacuously zero-bordered).`;
        structure_name = `any $\\vee e$-semigroup`;
    } else if (current_zb_result.regime === 'zero_bordered') {
        scope_note = `Every non-singleton block $\\Gamma \\in \\mathcal{P}$ satisfies $\\operatorname{lm}(\\alpha) = 0 = \\operatorname{rm}(\\alpha)$ for all $\\alpha \\in \\Gamma$; hence $\\mathcal{P}$ is a zero-bordered ideal assignment set.`;
        structure_name = `any distributive $le$-semigroup`;
    } else if (current_zb_result.regime === 'single_block') {
        scope_note = `Since $\\mathcal{P}$ is a single-block (trivial) ideal assignment set, the principal generator formula holds without requiring distributivity or zero borders.`;
        structure_name = `any $le$-semigroup`;
    } else {
        scope_note = `Note: $\\mathcal{P}$ is not a zero-bordered ideal assignment set. Although the stabilizer family $\\mathbb{E}(\\mathcal{P})$ is finite, the closed-form generator formula below is not guaranteed in general.`;
        structure_name = `a distributive $le$-semigroup (candidate formula)`;
    }

    let term_note = current_stabilizer_meta && current_stabilizer_meta.terminated
        ? `The stabilizer iteration terminates at step $k^* = ${current_stabilizer_meta.k_star}$, yielding`
        : `Computed minimal sets (step limit reached):`;

    let fullLatex = `\\begin{example}\nConsider the ideal assignment set $\\mathcal{P} = \\{ \\Gamma_1, \\dots, \\Gamma_{${current_P.length}} \\}$ on $\\mathsf{F}$ where\n\\[\n  ${P_latex}\n\\]\n${scope_note} ${term_note}\n\\begin{align*}\n${E_latex}\n\\end{align*}\nand in ${structure_name}, the principal $\\mathcal{P}$-ideal element generated by $a$ is given by\n\\[\n  ${formula_latex}\n\\]\n\\end{example}`;

    navigator.clipboard.writeText(fullLatex);
    let btn = e.currentTarget;
    let oldBtnText = btn.innerHTML;
    btn.innerHTML = '✅ Copied LaTeX to Clipboard!';
    btn.style.borderColor = 'var(--success)';
    setTimeout(() => {
        btn.innerHTML = oldBtnText;
        btn.style.borderColor = 'rgba(122,92,58,0.3)';
    }, 1800);
});

// ==========================================
// 7. Main Compute Pipeline (with live loading spinner & timing feedback)
// ==========================================
let isComputingNow = false;

function runComputeWithSpinner() {
    if (isComputingNow) return;
    isComputingNow = true;

    let computeBtn = document.getElementById('btn-compute');
    let statusBar = document.getElementById('compute-status-bar');
    let errorMsg = document.getElementById('error-msg');
    if (errorMsg) {
        errorMsg.style.display = 'none';
        errorMsg.innerText = '';
    }

    let origBtnHtml = computeBtn ? computeBtn.innerHTML : '';
    if (computeBtn) {
        computeBtn.classList.add('is-computing');
        computeBtn.disabled = true;
        computeBtn.innerHTML = '<span class="btn-spinner"></span> Computing Stabilizer Family...';
    }
    if (statusBar) {
        statusBar.className = 'compute-status-bar computing';
        statusBar.innerHTML = '<span class="status-spinner"></span><span>Computing stabilizer family, checking termination, and laying out Hasse diagram...</span>';
    }

    // Yield two frames so the browser visibly paints the loading spinner before synchronous WQO math runs
    const runWork = () => {
        let t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        let succeeded = executeComputeCore();
        let t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        let elapsedMs = Math.max(1, Math.round(t1 - t0));

        if (computeBtn) {
            computeBtn.classList.remove('is-computing');
            computeBtn.disabled = false;
            computeBtn.innerHTML = origBtnHtml || '🔍 Compute Stabilizer Family &amp; Generator Formula';
        }
        if (statusBar) {
            if (succeeded && current_stabilizer_meta) {
                statusBar.className = 'compute-status-bar done';
                let termStr = current_stabilizer_meta.terminated
                    ? `Certified at k* = ${current_stabilizer_meta.k_star}`
                    : 'Step limit reached';
                statusBar.innerHTML = `<span>✅</span><span>Done in <strong>${elapsedMs} ms</strong> · ${termStr} · |E(P)| = ${current_E.length}</span>`;
            } else {
                statusBar.className = 'compute-status-bar hidden';
                statusBar.innerHTML = '';
            }
        }
        isComputingNow = false;
    };

    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => setTimeout(runWork, 35));
    } else {
        setTimeout(runWork, 35);
    }
}

bindClick('btn-compute', runComputeWithSpinner);

function executeComputeCore() {
    let errorMsg = document.getElementById('error-msg');
    let resultsSection = document.getElementById('results');
    errorMsg.style.display = 'none';
    errorMsg.innerText = '';

    let rows = blocksContainer.querySelectorAll('.block-input');
    let P = [];
    let all_words_flat = [];

    try {
        rows.forEach((input, idx) => {
            let val = input.value.trim();
            if (!val) throw new Error(`Block \\(\\Gamma_{${idx + 1}}\\) is empty.`);
            let words = val.split(',').map(w => w.trim()).filter(w => w.length > 0);
            if (words.length === 0) throw new Error(`Block \\(\\Gamma_{${idx + 1}}\\) contains no valid words.`);
            for (let w of words) {
                if (!/^[01]+$/.test(w)) {
                    throw new Error(`Invalid word "${w}" in \\(\\Gamma_{${idx + 1}}\\). Words must consist only of 0 and 1.`);
                }
                if (!w.includes('0') || !w.includes('1')) {
                    throw new Error(`Word "${w}" in \\(\\Gamma_{${idx + 1}}\\) is not a full word (must contain both 0 and 1).`);
                }
                all_words_flat.push(w);
            }
            P.push(canonical_words(words));
        });

        // Validate disjointness and strict antichain property across all blocks
        let all_words_test = [];
        for (let i = 0; i < P.length; i++) {
            for (let w of P[i]) all_words_test.push({ word: w, block_idx: i + 1 });
        }
        for (let i = 0; i < all_words_test.length; i++) {
            for (let j = 0; j < all_words_test.length; j++) {
                if (i === j) continue;
                if (all_words_test[i].word === all_words_test[j].word) {
                    throw new Error(`Disjointness violation: word "${all_words_test[i].word}" appears in both \\(\\Gamma_{${all_words_test[i].block_idx}}\\) and \\(\\Gamma_{${all_words_test[j].block_idx}}\\). Blocks must be mutually disjoint.`);
                }
                if (is_reduction(all_words_test[i].word, all_words_test[j].word)) {
                    throw new Error(`Antichain violation: "${all_words_test[i].word}" (in \\(\\Gamma_{${all_words_test[i].block_idx}}\\)) reduces "${all_words_test[j].word}" (in \\(\\Gamma_{${all_words_test[j].block_idx}}\\)) under \\(\\le\\) (note that \\(0 \\le_C 1\\)). The union of all blocks must form an antichain of \\(\\mathbf{F}\\).`);
                }
            }
        }

        let l_gamma = Math.max(...all_words_flat.map(w => w.length)) - 1;

        // 1. Zero-Bordered Check
        let zb = verify_zero_bordered(P);
        current_zb_result = zb;

        let bannerCard = document.getElementById('admissible-banner-card');
        let bannerIcon = document.getElementById('admissible-banner-icon');
        let bannerTitle = document.getElementById('admissible-banner-title');
        let bannerDesc = document.getElementById('admissible-banner-desc');
        let bannerBadge = document.getElementById('admissible-banner-badge');

        if (zb.regime === 'identity') {
            bannerCard.className = 'admissible-banner-card pass';
            bannerIcon.innerText = '✨';
            bannerTitle.innerText = 'Identity Ideal Assignment Set (Zero-Bordered)';
            bannerDesc.innerHTML = 'Every block is a singleton (vacuously zero-bordered). The principal generator formula holds on every <strong>\\(\\vee e\\)-semigroup</strong> (no lattice distributivity required).';
            bannerBadge.className = 'badge-status pass';
            bannerBadge.innerText = '✅ Valid on all ∨e-Semigroups';
        } else if (zb.regime === 'zero_bordered') {
            bannerCard.className = 'admissible-banner-card pass';
            bannerIcon.innerText = '🌟';
            bannerTitle.innerText = 'Zero-Bordered Ideal Assignment Set';
            let multiCount = zb.blocks.filter(b => !b.is_singleton).length;
            bannerDesc.innerHTML = `All ${multiCount} non-singleton block${multiCount > 1 ? 's' : ''} consist solely of words starting and ending with \\(0\\). The principal generator formula holds on every <strong>distributive \\(le\\)-semigroup</strong>.`;
            bannerBadge.className = 'badge-status pass';
            bannerBadge.innerText = '✅ Valid on Distributive LE';
        } else if (zb.regime === 'single_block') {
            bannerCard.className = 'admissible-banner-card warn';
            bannerIcon.innerText = '📘';
            bannerTitle.innerText = 'Single-Block (Trivial) Ideal Assignment Set';
            bannerDesc.innerHTML = 'Although \\(\\Gamma_1\\) is not zero-bordered, a single-block partition still admits the exact principal generator formula on every <strong>\\(le\\)-semigroup</strong> (distributivity not required).';
            bannerBadge.className = 'badge-status warn';
            bannerBadge.innerText = '✅ Valid on all LE (1-Block)';
        } else {
            bannerCard.className = 'admissible-banner-card fail';
            bannerIcon.innerText = '⚠️';
            bannerTitle.innerText = 'Non-Zero-Bordered Multi-Block Partition';
            let failedLabels = zb.failed_blocks.map(b => `\\(\\Gamma_{${b.index}}\\)`).join(', ');
            bannerDesc.innerHTML = `Non-singleton block${zb.failed_blocks.length > 1 ? 's' : ''} ${failedLabels} contain words not bordered by \\(0\\). The stabilizer family \\(\\mathbb{E}(\\mathcal{P})\\) is still finite, but the closed-form generator formula is not guaranteed in general.`;
            bannerBadge.className = 'badge-status fail';
            bannerBadge.innerText = '⚠️ Formula Not Guaranteed';
        }

        // 2. Compute Stabilizer Family & Termination Analysis
        let stab = compute_stabilizer_family(P);
        let E = stab.E;
        let meta = stab.meta;
        current_P = P;
        current_E = E;
        current_stabilizer_meta = meta;

        // Render Step 1 Summary
        document.getElementById('result-summary').innerHTML = `
            \\[ \\mathcal{P} = \\{ ${P.map((b, idx) => `\\Gamma_{${idx + 1}} = \\{ ${b.join(', ')} \\}`).join(',\\quad ')} \\} \\]
            <p>Total blocks \\(|\\mathcal{P}| = ${P.length}\\), maximum word length is \\(${l_gamma + 1}\\), giving length parameter \\(l_{\\mathcal{P}} = ${l_gamma}\\).</p>
            <p style="color: var(--success); font-weight:600; font-size:0.95rem;">✅ Verified: All blocks are mutually disjoint and their union forms a strict antichain on \\((\\mathsf{F}, \\le)\\).</p>
        `;

        // Render Step 2: Block-by-Block Zero-Bordered Table
        let zbRowsHtml = zb.blocks.map(b => {
            let typeLabel = b.is_singleton
                ? `<span class="condition-pill satisfied">Singleton (\\(|\\Gamma_{${b.index}}| = 1\\))</span>`
                : `<span class="condition-pill" style="background:rgba(122,92,58,0.08); border:1px solid rgba(122,92,58,0.25); color:var(--accent-purple);">Non-Singleton (\\(|\\Gamma_{${b.index}}| = ${b.size}\\))</span>`;

            let wordChips = b.words_info.map(wi => {
                if (b.is_singleton) {
                    return `<span class="word-chip">${wi.word} <small style="opacity:0.7;">(${wi.lm}…${wi.rm})</small></span>`;
                }
                let cls = wi.zero_bordered ? 'ok' : 'bad';
                let mark = wi.zero_bordered ? '✓' : '✗';
                return `<span class="word-chip ${cls}" title="lm=${wi.lm}, rm=${wi.rm}">${wi.word} <small>(${wi.lm}…${wi.rm} ${mark})</small></span>`;
            }).join(' ');

            let statusHtml;
            if (b.is_singleton) {
                statusHtml = `<span class="badge-status pass">✅ Exempt</span>`;
            } else if (b.passed) {
                statusHtml = `<span class="badge-status pass">✅ Zero-Bordered</span>`;
            } else {
                statusHtml = `<span class="badge-status fail">❌ Border ≠ 0</span>`;
            }

            return `
                <tr>
                    <td style="font-weight:700; white-space:nowrap;">\\(\\Gamma_{${b.index}}\\)</td>
                    <td>${typeLabel}</td>
                    <td>${wordChips}</td>
                    <td style="text-align:center; white-space:nowrap;">${statusHtml}</td>
                </tr>
            `;
        }).join('');

        document.getElementById('result-admissibility').innerHTML = `
            <div class="admissible-table-wrapper">
                <table class="admissible-table">
                    <thead>
                        <tr>
                            <th>Block</th>
                            <th>Block Type</th>
                            <th>Words &amp; Boundary Check \\((\\operatorname{lm}, \\operatorname{rm})\\)</th>
                            <th style="text-align:center;">Status</th>
                        </tr>
                    </thead>
                    <tbody>${zbRowsHtml}</tbody>
                </table>
            </div>
        `;

        // Render Step 3a: Termination Certificate & Step-by-Step Timeline
        let termBadgeClass = meta.terminated ? 'pass' : 'fail';
        let termBadgeText = meta.terminated
            ? `✅ Terminated & Certified at k* = ${meta.k_star}`
            : `⚠️ Step Limit Reached (Not Certified)`;

        let timelineItemsHtml = meta.steps.map((st, idx) => {
            let cls = 'timeline-step';
            let icon = '🔹';
            if (st.kind === 'verify') { cls += ' certified'; icon = '✅'; }
            else if (st.kind === 'limit') { cls += ' warning'; icon = '⚠️'; }
            let arrow = idx < meta.steps.length - 1 ? `<div class="timeline-arrow">→</div>` : '';
            return `
                <div class="${cls}">
                    <div class="timeline-step-title">
                        <span>${icon} ${st.title}</span>
                    </div>
                    <div style="color: var(--text-secondary);">${st.detail}</div>
                </div>
                ${arrow}
            `;
        }).join('');

        document.getElementById('result-termination').innerHTML = `
            <div class="termination-header">
                <div style="font-weight: 700; color: var(--text-primary); font-size: 0.98rem;">
                    ⏱️ Stabilizer Termination Analysis
                </div>
                <span class="badge-status ${termBadgeClass}">${termBadgeText}</span>
            </div>
            <div class="termination-timeline">${timelineItemsHtml}</div>
            <div class="termination-equality-note">
                <strong>Stabilizer Equality Check:</strong> ${meta.strict_equality_reason}
            </div>
        `;

        // Render Step 3b: Minimal Stabilizer Family List
        let e_items = E.map((set, idx) => {
            let is_initial = P.some(pb => [...pb].sort().join(',') === [...set].sort().join(','));
            let badge = '';
            if (set.origin_type === 'initial' || is_initial) {
                badge = `<span style="font-size:0.85em;font-weight:600;color:var(--accent-purple);">[Initial Block]</span>`;
            } else if (set.origin_type === 'concatenation') {
                let origin_str = set.origin_label ? ` <span style="font-size:0.85em;margin-left:4px;color:var(--text-secondary);">(from \\(${set.origin_label}\\))</span>` : '';
                badge = `<span style="font-weight:700;font-size:0.85em;color:#7e22ce;">[Concatenation]</span>${origin_str}`;
            } else {
                let origin_str = set.origin_label ? ` <span style="font-size:0.85em;margin-left:4px;color:var(--text-secondary);">(from \\(${set.origin_label}\\))</span>` : '';
                badge = `<span style="font-weight:700;font-size:0.85em;color:var(--accent-pink);">[Replacement]</span>${origin_str}`;
            }
            let copySetBtn = `<button class="btn-copy-set" type="button" data-words="${set.join(', ')}" title="Copy words in S_${idx + 1}" style="border: 1px solid var(--glass-border);background:#ffffff;padding:2px 8px;border-radius:6px;font-size:0.8rem;cursor:pointer;margin-left:8px;">📋 Copy</button>`;
            let step_k_val = set.step_k || 1;
            return `<li style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:10px;gap:8px;border-bottom:1px solid var(--glass-border);padding-bottom:8px;"><div>\\(S_${idx + 1} = \\{ ${set.join(', ')} \\}\\) ${badge} ${copySetBtn}</div><div style="font-weight:600;font-size:0.88em;font-family:monospace;color:var(--text-secondary);margin-left:auto;">step k=${step_k_val}</div></li>`;
        }).join('');
        document.getElementById('result-stabilizer').innerHTML = `<ul style="list-style-type:none;padding-left:0;line-height:1.8;margin:0;">${e_items}</ul>`;

        document.querySelectorAll('.btn-copy-set').forEach(btn => {
            btn.addEventListener('click', (e) => {
                navigator.clipboard.writeText(e.currentTarget.getAttribute('data-words'));
                let oldText = e.currentTarget.innerHTML;
                e.currentTarget.innerHTML = '✅ Copied!';
                setTimeout(() => { e.currentTarget.innerHTML = oldText; }, 1000);
            });
        });

        // Render Candidate Filter Log
        let logRows = current_checked_log.map((entry, idx) => {
            let statusBadge = entry.survived
                ? `<span style="font-weight:700;color:var(--success);">✅ Minimal (in \\(\\mathbb{E}\\))</span>`
                : `<span style="font-weight:600;color:var(--error);">❌ Reduced by \\(${entry.absorbed_by}\\)</span>`;
            let wordsPreview = entry.words.length > 5
                ? entry.words.slice(0, 5).join(', ') + `, ... (+${entry.words.length - 5} more)`
                : entry.words.join(', ');
            return `<tr style="border-bottom: 1px solid var(--glass-border);">
                <td style="padding: 8px; font-family: monospace;">\\(${entry.label}\\)</td>
                <td style="padding: 8px;">${entry.type}</td>
                <td style="padding: 8px; text-align: center;">\\(k=${entry.step_k}\\)</td>
                <td style="padding: 8px;">${statusBadge}</td>
                <td style="padding: 8px; font-family: monospace; font-size: 0.8rem;">\\(\\{ ${wordsPreview} \\}\\)</td>
                <td style="padding: 8px; text-align: center;"><button type="button" class="btn-log-detail" data-log-idx="${idx}">🔎 Proof</button></td>
            </tr>`;
        }).join('');

        let filterLogContainer = document.getElementById('filter-log-container');
        if (filterLogContainer) {
            filterLogContainer.innerHTML = `<table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--glass-border);">
                        <th style="padding: 8px;">Candidate Set</th>
                        <th style="padding: 8px;">Origin Type</th>
                        <th style="padding: 8px; text-align: center;">Step</th>
                        <th style="padding: 8px;">\\(\\min_{\\ll}\\) Status</th>
                        <th style="padding: 8px;">Words Preview</th>
                        <th style="padding: 8px; text-align: center;">Details</th>
                    </tr>
                </thead>
                <tbody>${logRows}</tbody>
            </table>`;
            filterLogContainer.querySelectorAll('.btn-log-detail').forEach(btn => {
                btn.addEventListener('click', () => {
                    let idx = parseInt(btn.getAttribute('data-log-idx'), 10);
                    let entry = lastCheckedLog[idx];
                    if (entry) openProofDetailModal(buildNodeFromLogEntry(entry));
                });
            });
        }

        let toggleBtn = document.getElementById('btn-toggle-filter-log');
        if (toggleBtn && filterLogContainer) {
            toggleBtn.onclick = () => {
                filterLogContainer.classList.toggle('hidden');
                toggleBtn.innerHTML = filterLogContainer.classList.contains('hidden')
                    ? '🔍 Inspect Candidate Filter Log (\\(\\min_{\\ll}\\))'
                    : '🙈 Hide Candidate Filter Log';
                safeTypeset([toggleBtn, filterLogContainer]);
            };
        }

        // Render Clean Interactive SVG Diagram (Hasse Diagram by default!)
        lastComputedP = P;
        lastComputedE = E;
        lastCheckedLog = current_checked_log;
        selectedDiagramNodeId = null;
        renderInteractiveDiagram(currentGraphMode);

        // Render Interesting Expansion Radar
        let rareBox = document.getElementById('rare-radar-box');
        let rareIcon = document.getElementById('rare-radar-icon');
        let rareTitle = document.getElementById('rare-radar-title');
        let rareText = document.getElementById('rare-radar-text');
        let rareBadge = document.getElementById('rare-radar-badge');

        let concatCount = E.filter(s => s.origin_type === 'concatenation').length;
        let replaceCount = E.filter(s => s.origin_type === 'replacement').length;
        let maxK = Math.max(...E.map(s => s.step_k || 1));

        let rareReasons = [];
        if (maxK >= 3) rareReasons.push(`Deep stabilization hierarchy reached (step k=${maxK}).`);
        if (concatCount >= 1) rareReasons.push(`Surviving concatenation set${concatCount > 1 ? 's' : ''}: ${concatCount}.`);
        if (replaceCount >= 1) rareReasons.push(`Surviving replacement set${replaceCount > 1 ? 's' : ''}: ${replaceCount}.`);
        if (E.length >= P.length + 2) rareReasons.push(`Rich expansion: |E| = ${E.length} vs |P| = ${P.length}.`);

        if (rareBox) {
            if (rareReasons.length > 0) {
                if (rareText) rareText.innerText = rareReasons.join(' ');
                rareBox.classList.remove('hidden');
                if (replaceCount > 0) {
                    rareBox.style.border = '1px solid var(--accent-pink)';
                    rareBox.style.background = 'linear-gradient(135deg, rgba(251,191,36,0.14) 0%, rgba(245,158,11,0.04) 100%)';
                    if (rareIcon) rareIcon.innerText = '🏆';
                    if (rareTitle) {
                        rareTitle.style.color = 'var(--accent-pink)';
                        rareTitle.innerText = 'Non-Trivial Stabilizer Expansion Detected';
                    }
                    if (rareBadge) rareBadge.innerText = `k* = ${meta.k_star}`;
                } else {
                    rareBox.style.border = '1px solid var(--glass-border)';
                    rareBox.style.background = 'var(--bg-secondary)';
                    if (rareIcon) rareIcon.innerText = '🥈';
                    if (rareTitle) {
                        rareTitle.style.color = 'var(--text-primary)';
                        rareTitle.innerText = 'Surviving Concatenation Structure Detected';
                    }
                    if (rareBadge) rareBadge.innerText = `k* = ${meta.k_star}`;
                }
            } else {
                rareBox.classList.add('hidden');
            }
        }

        // Render Step 4 Valuations
        let val_items = E.map((set, idx) => {
            let vals = set.map(w => word_valuation_latex(w));
            let meet_expr = vals.length === 1 ? vals[0] : `(${vals.join(' \\wedge ')})`;
            return `<li>For \\(S_${idx + 1} = \\{ ${set.join(', ')} \\}\\): \\(\\bigwedge_{\\omega \\in S_${idx + 1}} \\overline{\\omega}(a) = ${meet_expr}\\)</li>`;
        }).join('');
        document.getElementById('result-valuations').innerHTML = `<ul style="list-style-type:none;padding-left:0;line-height:2;">${val_items}</ul>`;

        // Render Step 5 Generator Formula
        let join_powers = [];
        for (let j = 1; j <= l_gamma; j++) {
            join_powers.push(j === 1 ? 'a' : (j < 10 ? `a^${j}` : `a^{${j}}`));
        }
        let meet_terms = E.map(set => {
            let vals = set.map(w => word_valuation_latex(w));
            return vals.length === 1 ? vals[0] : `(${vals.join(' \\wedge ')})`;
        });

        let all_summands = [...join_powers, ...meet_terms];
        let unique_summands = [];
        let seen = new Set();
        for (let sum of all_summands) {
            if (!seen.has(sum)) {
                seen.add(sum);
                unique_summands.push(sum);
            }
        }
        current_formula_summands = unique_summands;

        let formulaTitleEl = document.getElementById('formula-card-title');
        let formulaDescEl = document.getElementById('formula-scope-desc');
        if (zb.regime === 'identity') {
            formulaTitleEl.textContent = 'Principal Partition Ideal Generator Formula (all ∨e-semigroups)';
            formulaDescEl.innerHTML = 'Because \\(\\mathcal{P}\\) is an identity ideal assignment set (all blocks are singletons), the join over the stabilizer family yields the exact principal ideal element \\(\\langle a \\rangle_{\\mathcal{P}}\\) in every <strong>\\(\\vee e\\)-semigroup</strong>:';
        } else if (zb.regime === 'zero_bordered') {
            formulaTitleEl.textContent = 'Principal Partition Ideal Generator Formula (Distributive le-semigroups)';
            formulaDescEl.innerHTML = 'Because \\(\\mathcal{P}\\) is a zero-bordered ideal assignment set, the join over the stabilizer family yields the exact principal ideal element \\(\\langle a \\rangle_{\\mathcal{P}}\\) in every <strong>distributive \\(le\\)-semigroup</strong>:';
        } else if (zb.regime === 'single_block') {
            formulaTitleEl.textContent = 'Principal Partition Ideal Generator Formula (Single-Block le-semigroups)';
            formulaDescEl.innerHTML = 'Because \\(\\mathcal{P}\\) consists of a single block \\(\\Gamma_1\\), the formula below yields the exact principal ideal element \\(\\langle a \\rangle_{\\mathcal{P}}\\) in every <strong>\\(le\\)-semigroup</strong>:';
        } else {
            formulaTitleEl.textContent = 'Stabilizer Join Expression (Unverified for Non-Zero-Bordered Multi-Block)';
            formulaDescEl.innerHTML = '<span style="color:var(--error);font-weight:600;">⚠️ Caution:</span> \\(\\mathcal{P}\\) is not zero-bordered. While \\(\\mathbb{E}(\\mathcal{P})\\) is finite, the expression below is not guaranteed to equal \\(\\langle a \\rangle_{\\mathcal{P}}\\) on all distributive \\(le\\)-semigroups:';
        }

        let formula_str = `\\langle a \\rangle_{\\mathcal{P}} = ${unique_summands.join(' \\vee ')}`;
        document.getElementById('result-formula').innerHTML = `\\[ ${formula_str} \\]`;

        resultsSection.classList.remove('hidden');
        safeTypeset([resultsSection, blocksContainer]);
        return true;
    } catch (err) {
        errorMsg.innerText = err.message;
        errorMsg.style.display = 'block';
        resultsSection.classList.add('hidden');
        safeTypeset([errorMsg, blocksContainer]);
        return false;
    }
}

// ==========================================
// 8. Pure Interactive SVG Diagram Engine (Freese Hasse + Layered Step Lineage)
//    Inspired by poset_draw: bottom-up Hasse, transitive reduction (covering edges only),
//    Freese 3-phase horizontal force layout, crossing minimization & vertex-on-edge clearance!
// ==========================================
let currentGraphMode = 'wqo'; // Default to clean bottom-up Hasse diagram!
let showAbsorbedInLineage = false;
let showReplacerEdges = false;
let showSelfAndMixedGroups = false;
let lastComputedP = [];
let lastComputedE = [];
let lastCheckedLog = [];
let selectedDiagramNodeId = null;
let currentDiagramState = null; // { nodes, edges, viewBox, panX, panY, zoom, ... }

function pointToSegmentDist(px, py, ax, ay, bx, by) {
    let dx = bx - ax, dy = by - ay;
    let len2 = dx * dx + dy * dy;
    if (len2 < 1e-9) return Math.hypot(px - ax, py - ay);
    let t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function countSegmentCrossings(x, y, edgesIdx) {
    let cross = 0;
    const ccw = (ax, ay, bx, by, cx, cy) => (cy - ay) * (bx - ax) - (by - ay) * (cx - ax);
    for (let i = 0; i < edgesIdx.length; i++) {
        let [a, b] = edgesIdx[i];
        for (let j = i + 1; j < edgesIdx.length; j++) {
            let [c, d] = edgesIdx[j];
            if (a === c || a === d || b === c || b === d) continue;
            let d1 = ccw(x[a], y[a], x[b], y[b], x[c], y[c]);
            let d2 = ccw(x[a], y[a], x[b], y[b], x[d], y[d]);
            let d3 = ccw(x[c], y[c], x[d], y[d], x[a], y[a]);
            let d4 = ccw(x[c], y[c], x[d], y[d], x[b], y[b]);
            if (((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
                ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))) {
                cross++;
            }
        }
    }
    return cross;
}

// Freese Hasse layout (poset_draw principles):
// - Edges point upward from smaller (bottom) to larger (top)
// - Minimal elements in E(P) sit cleanly on rank 0 (bottom)
// - Crossing-minimization swaps + Freese 3-phase horizontal attraction/repulsion + clearance repair
function computeFreeseHasseLayout(nodes, coverEdges) {
    let n = nodes.length;
    if (n === 0) return { minX: 0, minY: 0, width: 520, height: 360, lanes: null };

    let idxOf = {};
    nodes.forEach((nd, i) => { idxOf[nd.id] = i; });

    let up = Array.from({ length: n }, () => []);
    let down = Array.from({ length: n }, () => []);
    let edgesIdx = [];
    for (let e of coverEdges) {
        let u = idxOf[e.from], v = idxOf[e.to];
        if (u === undefined || v === undefined || u === v) continue;
        up[u].push(v);
        down[v].push(u);
        edgesIdx.push([u, v]);
    }

    // Height (longest chain down to minimal): minimal elements have height 0 (bottom row)
    let height = new Int32Array(n).fill(-1);
    function getH(u) {
        if (height[u] !== -1) return height[u];
        let h = 0;
        for (let p of down[u]) h = Math.max(h, getH(p) + 1);
        height[u] = h;
        return h;
    }
    for (let i = 0; i < n; i++) getH(i);

    // Depth (longest chain up to maximal)
    let depth = new Int32Array(n).fill(-1);
    function getD(u) {
        if (depth[u] !== -1) return depth[u];
        let d = 0;
        for (let c of up[u]) d = Math.max(d, getD(c) + 1);
        depth[u] = d;
        return d;
    }
    for (let i = 0; i < n; i++) getD(i);

    // Reachability for comparability
    let leq = Array.from({ length: n }, () => new Uint8Array(n));
    for (let i = 0; i < n; i++) {
        let stack = [...up[i]];
        while (stack.length) {
            let cur = stack.pop();
            if (leq[i][cur]) continue;
            leq[i][cur] = 1;
            for (let nxt of up[cur]) if (!leq[i][nxt]) stack.push(nxt);
        }
    }

    // Vertical rank y (world coords, upward positive):
    // Anchor minimal elements (survived in E) firmly at rank 0 (bottom), place dominated sets cleanly above by height!
    let maxH = Math.max(0, ...height);
    let y = new Float64Array(n);
    for (let i = 0; i < n; i++) {
        if (height[i] === 0) {
            y[i] = 0;
        } else {
            // Balanced Freese rank shifted upward while preserving strict bottom-to-top covering order
            let freeseR = (height[i] - depth[i] + maxH) / 2.0;
            y[i] = Math.max(height[i], Math.round(freeseR * 2) / 2);
        }
    }
    // Ensure every covering edge u -> v has y[v] >= y[u] + 0.75
    for (let pass = 0; pass < n; pass++) {
        for (let [u, v] of edgesIdx) {
            if (y[v] < y[u] + 1.0) y[v] = y[u] + 1.0;
        }
    }

    // Group by rank
    let levelsMap = new Map();
    for (let i = 0; i < n; i++) {
        let key = Math.round(y[i] * 100);
        if (!levelsMap.has(key)) levelsMap.set(key, []);
        levelsMap.get(key).push(i);
    }
    let levelKeys = Array.from(levelsMap.keys()).sort((a, b) => a - b);

    // Initial horizontal spread
    let x = new Float64Array(n);
    for (let key of levelKeys) {
        let row = levelsMap.get(key);
        let m = row.length;
        row.forEach((u, k) => {
            x[u] = (k - (m - 1) / 2) * 2.0;
        });
    }

    // Barycenter sweeps + adjacent swap crossing minimization
    for (let pass = 0; pass < 6; pass++) {
        // Bottom-up barycenter
        for (let li = 1; li < levelKeys.length; li++) {
            let row = levelsMap.get(levelKeys[li]);
            row.sort((a, b) => {
                let ba = down[a].length ? down[a].reduce((s, p) => s + x[p], 0) / down[a].length : x[a];
                let bb = down[b].length ? down[b].reduce((s, p) => s + x[p], 0) / down[b].length : x[b];
                return ba - bb;
            });
            let m = row.length;
            row.forEach((u, k) => { x[u] = (k - (m - 1) / 2) * 2.0; });
        }
        // Top-down barycenter
        for (let li = levelKeys.length - 2; li >= 0; li--) {
            let row = levelsMap.get(levelKeys[li]);
            row.sort((a, b) => {
                let ba = up[a].length ? up[a].reduce((s, c) => s + x[c], 0) / up[a].length : x[a];
                let bb = up[b].length ? up[b].reduce((s, c) => s + x[c], 0) / up[b].length : x[b];
                return ba - bb;
            });
            let m = row.length;
            row.forEach((u, k) => { x[u] = (k - (m - 1) / 2) * 2.0; });
        }
        // Greedy same-level pairwise swap to strictly reduce crossings
        let bestC = countSegmentCrossings(x, y, edgesIdx);
        let improved = false;
        for (let key of levelKeys) {
            let row = levelsMap.get(key);
            for (let a = 0; a < row.length; a++) {
                for (let b = a + 1; b < row.length; b++) {
                    let u = row[a], v = row[b];
                    let tmp = x[u]; x[u] = x[v]; x[v] = tmp;
                    let c = countSegmentCrossings(x, y, edgesIdx);
                    if (c < bestC) {
                        bestC = c;
                        improved = true;
                    } else {
                        x[v] = x[u]; x[u] = tmp;
                    }
                }
            }
        }
        if (!improved && pass >= 2) break;
    }

    // Freese 3-phase horizontal force refinement (keeps y fixed, aligns comparable pairs cleanly)
    let z = new Float64Array(n);
    for (let i = 0; i < n; i++) z[i] = y[i] * 2.0;

    let attFac = 0.12 / Math.sqrt(Math.max(1, n));
    let repFac = 1.0 / Math.sqrt(Math.max(1, n));
    let phases = [
        { att: 0.50 * attFac, rep: 2.5 * repFac, iters: 25 },
        { att: 2.50 * attFac, rep: 0.6 * repFac, iters: 25 },
        { att: 0.85 * attFac, rep: 1.4 * repFac, iters: 35 }
    ];
    let fx = new Float64Array(n);
    for (let ph of phases) {
        for (let it = 0; it < ph.iters; it++) {
            fx.fill(0);
            for (let i = 0; i < n; i++) {
                for (let j = i + 1; j < n; j++) {
                    let dx = x[j] - x[i];
                    let dz = z[j] - z[i];
                    if (leq[i][j] || leq[j][i]) {
                        let f = ph.att * dx;
                        fx[i] += f;
                        fx[j] -= f;
                    } else {
                        let adx = Math.abs(dx), adz = Math.abs(dz);
                        let denom = Math.max(0.08, adx * adx * adx + adz * adz * adz);
                        let dir = dx >= 0 ? 1 : -1;
                        let f = ph.rep * dir / denom;
                        fx[i] -= f;
                        fx[j] += f;
                    }
                }
            }
            for (let i = 0; i < n; i++) {
                let step = Math.max(-0.25, Math.min(0.25, fx[i]));
                x[i] += step;
            }
            // Enforce minimum spacing per rank (never overlap node boxes)
            for (let key of levelKeys) {
                let row = levelsMap.get(key).slice().sort((a, b) => x[a] - x[b]);
                for (let k = 1; k < row.length; k++) {
                    let prev = row[k - 1], cur = row[k];
                    if (x[cur] - x[prev] < 1.75) {
                        let mid = 0.5 * (x[prev] + x[cur]);
                        x[prev] = mid - 0.875;
                        x[cur] = mid + 0.875;
                    }
                }
            }
        }
    }

    // Vertex-on-edge clearance repair (poset_draw): nudge any node sitting too close to an unrelated edge
    for (let pass = 0; pass < 8; pass++) {
        let moved = false;
        for (let [u, v] of edgesIdx) {
            let minY = Math.min(y[u], y[v]) + 0.05;
            let maxY = Math.max(y[u], y[v]) - 0.05;
            for (let w = 0; w < n; w++) {
                if (w === u || w === v) continue;
                if (y[w] <= minY || y[w] >= maxY) continue;
                let d = pointToSegmentDist(x[w], y[w], x[u], y[u], x[v], y[v]);
                if (d < 0.42) {
                    let t = (y[w] - y[u]) / (y[v] - y[u]);
                    let ex = x[u] + t * (x[v] - x[u]);
                    let pushDir = x[w] >= ex ? 1 : -1;
                    x[w] += pushDir * (0.48 - d);
                    moved = true;
                }
            }
        }
        if (!moved) break;
    }

    // Center horizontally and map to crisp SVG pixel coordinates (bottom-up!)
    let minX = Math.min(...x), maxX = Math.max(...x);
    let midX = 0.5 * (minX + maxX);
    let maxRank = Math.max(...y);

    const SCALE_X = 96;
    const SCALE_Y = 108;
    const PAD_X = 105;
    const PAD_Y = 82;

    for (let i = 0; i < n; i++) {
        nodes[i].sx = (x[i] - midX) * SCALE_X;
        nodes[i].sy = (maxRank - y[i]) * SCALE_Y; // rank 0 -> bottom!
        nodes[i].rank = y[i];
    }

    let minSX = Math.min(...nodes.map(nd => nd.sx)) - PAD_X;
    let maxSX = Math.max(...nodes.map(nd => nd.sx)) + PAD_X;
    let minSY = Math.min(...nodes.map(nd => nd.sy)) - PAD_Y;
    let maxSY = Math.max(...nodes.map(nd => nd.sy)) + PAD_Y;

    return {
        minX: minSX,
        minY: minSY,
        width: Math.max(520, maxSX - minSX),
        height: Math.max(360, maxSY - minSY),
        lanes: null
    };
}

// Layered Step-by-Step Swimlane Layout for Lineage & RepSet Groups Modes (zero cycles, zero spaghetti)
function computeLineageSwimlaneLayout(nodes, primaryEdges, isGroups = false) {
    let n = nodes.length;
    if (n === 0) return { minX: 0, minY: 0, width: 520, height: 360, lanes: [] };

    // Assign lane index:
    // Lane 0: Initial blocks
    // Lane 1: Step 1 Concatenations (only if present)
    // Lane 2+: Step k Replacements (grouped by step_k)
    let laneBuckets = new Map();
    for (let nd of nodes) {
        let laneKey;
        if (typeof nd.lane_key === 'number') laneKey = nd.lane_key;
        else if (nd.origin_type === 'initial') laneKey = 0;
        else if (nd.origin_type === 'concatenation') laneKey = 1;
        else laneKey = (nd.step_k || 2);
        if (!laneBuckets.has(laneKey)) laneBuckets.set(laneKey, []);
        laneBuckets.get(laneKey).push(nd);
    }

    let sortedKeys = Array.from(laneBuckets.keys()).sort((a, b) => a - b);
    let nodeById = Object.fromEntries(nodes.map(nd => [nd.id, nd]));

    const NODE_GAP_X = isGroups ? 204 : 165;
    const LANE_GAP_Y = isGroups ? 128 : 122;
    const LEFT_GUTTER = isGroups ? 158 : 130;
    const MAX_PER_ROW = isGroups ? 6 : 999;
    const SUB_ROW_GAP_Y = 74;

    let lanes = [];
    let curY = 0;
    sortedKeys.forEach((lk, laneIdx) => {
        let row = laneBuckets.get(lk);
        // Sort row by barycenter of primary parents in earlier lanes (minimizes crossings!)
        if (laneIdx > 0) {
            row.sort((a, b) => {
                let pa = a.base_parent_id && nodeById[a.base_parent_id] ? nodeById[a.base_parent_id].sx : 0;
                let pb = b.base_parent_id && nodeById[b.base_parent_id] ? nodeById[b.base_parent_id].sx : 0;
                if (pa !== pb) return pa - pb;
                if (a.survived !== b.survived) return a.survived ? -1 : 1;
                return a.id.localeCompare(b.id);
            });
        }

        let m = row.length;
        let numSubRows = Math.max(1, Math.ceil(m / MAX_PER_ROW));
        let perRow = Math.ceil(m / numSubRows); // Balanced rows (e.g., 9 -> 5 + 4 instead of 6 + 3)

        if (laneIdx > 0) {
            let prevLane = lanes[laneIdx - 1];
            let prevBottom = prevLane.yTop + prevLane.height;
            curY = prevBottom + (isGroups ? 58 : 34);
        }

        let firstRowY = curY;
        for (let r = 0; r < numSubRows; r++) {
            let slice = row.slice(r * perRow, (r + 1) * perRow);
            let sm = slice.length;
            let ry = firstRowY + r * SUB_ROW_GAP_Y;
            slice.forEach((nd, k) => {
                nd.sx = (k - (sm - 1) / 2) * NODE_GAP_X;
                nd.sy = ry;
            });
        }

        let lastRowY = firstRowY + (numSubRows - 1) * SUB_ROW_GAP_Y;
        let bandTop = firstRowY - 44;
        let bandHeight = (lastRowY - firstRowY) + 88;
        let bandCenterY = (firstRowY + lastRowY) / 2;

        let isVerifyOnlyLane = lk > 1 && current_stabilizer_meta && current_stabilizer_meta.terminated &&
            lk === current_stabilizer_meta.k_star + 1 && row.every(nd => !nd.survived);
        let laneTitle = lk === 0 ? 'Initial Blocks' : (lk === 1 ? 'Step 1 · Concat' : (isVerifyOnlyLane ? `Step ${lk} · Verify (k*=${lk - 1})` : `Step ${lk} · RepSet`));
        lanes.push({ key: lk, y: bandCenterY, yTop: bandTop, height: bandHeight, title: laneTitle });
    });

    let padSide = isGroups ? 124 : 110;
    let minSX = Math.min(...nodes.map(nd => nd.sx)) - padSide - LEFT_GUTTER;
    let maxSX = Math.max(...nodes.map(nd => nd.sx)) + padSide;
    let minSY = lanes.length > 0 ? lanes[0].yTop - 22 : -66;
    let lastLane = lanes[lanes.length - 1];
    let maxSY = lastLane ? (lastLane.yTop + lastLane.height + 22) : 66;

    return {
        minX: minSX,
        minY: minSY,
        width: Math.max(580, maxSX - minSX),
        height: Math.max(360, maxSY - minSY),
        lanes
    };
}

function buildDiagramNodes(includeAbsorbed) {
    let P = lastComputedP;
    let E = lastComputedE;
    let log = lastCheckedLog;
    let nodeMap = {};

    // 1. Initial blocks P
    for (let i = 0; i < P.length; i++) {
        let block = P[i];
        let nId = block.node_id || `G${i + 1}`;
        let sIdx = E.findIndex(s => s.join(',') === block.join(','));
        if (sIdx !== -1) {
            nodeMap[nId] = {
                id: nId,
                shortTitle: `Γ${i + 1} ≡ S${sIdx + 1}`,
                subtitle: block.length <= 2 ? `{${block.join(', ')}}` : `{${block[0]}, … (${block.length})}`,
                kind: 'initial_survived',
                origin_type: 'initial',
                set_type: 'Initial Block (Minimal)',
                display_label: `\\Gamma_{${i + 1}} \\equiv S_{${sIdx + 1}}`,
                origin_label: `\\Gamma_{${i + 1}}`,
                survived: true,
                words: block,
                step_k: 1,
                base_parent_id: null,
                replacer_parent_ids: [],
                parent_ids: []
            };
        } else {
            let logItem = log.find(item => item.words && item.words.join(',') === block.join(','));
            nodeMap[nId] = {
                id: nId,
                shortTitle: `Γ${i + 1}`,
                subtitle: 'Absorbed',
                kind: 'absorbed',
                origin_type: 'initial',
                set_type: 'Initial Block (Absorbed)',
                display_label: `\\Gamma_{${i + 1}}`,
                origin_label: `\\Gamma_{${i + 1}}`,
                survived: false,
                absorbed_by: (logItem && logItem.absorbed_by) || '\\mathbb{E}',
                words: block,
                step_k: 1,
                base_parent_id: null,
                replacer_parent_ids: [],
                parent_ids: []
            };
        }
    }

    // 2. Surviving minimal sets in E (excluding initial already added)
    for (let j = 0; j < E.length; j++) {
        let set = E[j];
        if (set.origin_type === 'initial') continue;
        let nId = set.node_id || `S${j + 1}`;
        if (!nodeMap[nId]) {
            let isRep = set.origin_type === 'replacement';
            nodeMap[nId] = {
                id: nId,
                shortTitle: `S${j + 1}`,
                subtitle: set.length <= 2 && set.join(', ').length <= 16 ? `{${set.join(', ')}}` : (isRep ? `RepSet · k=${set.step_k}` : 'Concat · k=1'),
                kind: isRep ? 'replacement' : 'concatenation',
                origin_type: set.origin_type || 'replacement',
                set_type: isRep ? 'Surviving Replacement Set' : 'Surviving Concatenation Set',
                display_label: `S_{${j + 1}}`,
                origin_label: set.origin_label || '',
                survived: true,
                words: set,
                step_k: set.step_k || 1,
                base_parent_id: set.base_parent_id || (set.parent_ids && set.parent_ids[0]) || null,
                replacer_parent_ids: set.replacer_parent_ids || [],
                parent_ids: set.parent_ids || []
            };
        }
    }

    // 3. Optionally include representative absorbed candidates (capped cleanly so SVG stays crisp & readable!)
    if (includeAbsorbed) {
        let maxAbs = 7;
        let seenWordKeys = new Set(Object.values(nodeMap).map(nd => canonical_words(nd.words).join(',')));
        let candidates = [];
        for (let item of log) {
            if (item.survived || !item.node_id || nodeMap[item.node_id]) continue;
            let wkey = canonical_words(item.words || []).join(',');
            if (seenWordKeys.has(wkey)) continue;
            seenWordKeys.add(wkey);
            candidates.push(item);
        }
        // Prioritize shorter/cleaner candidates & concatenations first so Hasse chains read clearly
        candidates.sort((a, b) => {
            let ca = a.type === 'Concatenation' ? 0 : 1;
            let cb = b.type === 'Concatenation' ? 0 : 1;
            if (ca !== cb) return ca - cb;
            return total_word_len(a.words || []) - total_word_len(b.words || []);
        });
        let addedAbs = 0;
        for (let item of candidates.slice(0, maxAbs)) {
            addedAbs++;
            let tag = item.type === 'Concatenation' ? 'Concat' : `Rep k=${item.step_k}`;
            let wordsPreview = (item.words || []).join(', ');
            nodeMap[item.node_id] = {
                id: item.node_id,
                shortTitle: wordsPreview.length <= 14 ? `{${wordsPreview}}` : `C${addedAbs} (${tag})`,
                subtitle: `Absorbed · ${tag}`,
                kind: 'absorbed',
                origin_type: item.type === 'Concatenation' ? 'concatenation' : 'replacement',
                set_type: `Absorbed Candidate (${item.type})`,
                display_label: item.label || `C_{${addedAbs}}`,
                origin_label: item.label || '',
                survived: false,
                absorbed_by: item.absorbed_by || '\\mathbb{E}',
                words: item.words || [],
                step_k: item.step_k || 1,
                base_parent_id: item.base_parent_id || (item.parent_ids && item.parent_ids[0]) || null,
                replacer_parent_ids: item.replacer_parent_ids || [],
                parent_ids: item.parent_ids || []
            };
        }
    }

    return nodeMap;
}

function inspectNode(node) {
    let panel = document.getElementById('node-inspector-panel');
    if (!panel || !node) return;

    let E = lastComputedE;
    let reduces = [];
    let reducedBy = [];

    if (node.words && Array.isArray(node.words)) {
        for (let idx = 0; idx < E.length; idx++) {
            let s = E[idx];
            if (s.join(',') !== node.words.join(',')) {
                if (set_ll(node.words, s)) reduces.push(`S_{${idx + 1}}`);
                if (set_ll(s, node.words)) reducedBy.push(`S_{${idx + 1}}`);
            }
        }
    }

    let statusHtml = node.survived
        ? '<span style="font-weight:700;font-size:0.88rem;color:var(--success);">✅ Minimal Stabilizer Element (in \\(\\mathbb{E}(\\mathcal{P})\\))</span>'
        : `<span style="font-weight:700;font-size:0.88rem;color:var(--error);">❌ Absorbed — reduced by \\(${node.absorbed_by || '\\mathbb{E}'}\\) under \\(\\ll\\)</span>`;

    let wordTags = (node.words || []).map(w => `<span class="inspector-word-tag">${w}</span>`).join('');
    let wordsRaw = (node.words || []).join(', ');

    panel.innerHTML = `
        <div style="border-bottom: 1px dashed var(--glass-border); padding-bottom: 12px; margin-bottom: 12px;">
            <span style="font-size:0.74rem; text-transform:uppercase; letter-spacing:0.8px; border: 1px solid var(--glass-border); background:var(--bg-secondary); padding:3px 8px; border-radius:6px; font-weight:700; color:var(--text-secondary);">${node.set_type}</span>
            <h3 style="margin: 10px 0 6px 0; font-size: 1.3rem;">\\(${node.display_label}\\)</h3>
            <div style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5;">Origin: \\(${node.origin_label || 'User Defined'}\\) · Step \\(k=${node.step_k || 1}\\)</div>
            <div style="margin-top: 8px;">${statusHtml}</div>
        </div>
        <div style="flex-grow: 1;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <span style="font-size:0.88rem; font-weight:700;">Words (${(node.words || []).length}):</span>
                <button id="btn-inspector-copy-words" type="button" class="diagram-btn" style="padding:3px 9px;font-size:0.76rem;">📋 Copy</button>
            </div>
            <div style="max-height: 185px; overflow-y: auto; padding: 8px; border-radius: 8px; border: 1px solid var(--glass-border); background: var(--bg-secondary);">
                ${wordTags}
            </div>
        </div>
        <div style="margin-top: 14px; border-top: 1px dashed var(--glass-border); padding-top: 12px; font-size:0.86rem; line-height: 1.65;">
            <div>⬆️ <strong>Reduces in \\(\\mathbb{E}\\) (\\(\\ll\\)):</strong> ${reduces.length > 0 ? `\\(${reduces.join(', ')}\\)` : 'None'}</div>
            <div>⬇️ <strong>Reduced by \\(\\mathbb{E}\\) (\\(\\gg\\)):</strong> ${reducedBy.length > 0 ? `\\(${reducedBy.join(', ')}\\)` : 'None (Minimal)'}</div>
            <button id="btn-inspector-detailed-proof" type="button" class="btn-detailed-proof">🔎 Show Detailed Derivation &amp; Proof</button>
        </div>
    `;

    let copyBtn = document.getElementById('btn-inspector-copy-words');
    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(wordsRaw);
            copyBtn.textContent = '✅ Copied!';
            setTimeout(() => { copyBtn.textContent = '📋 Copy'; }, 1200);
        });
    }
    let detailBtn = document.getElementById('btn-inspector-detailed-proof');
    if (detailBtn) {
        detailBtn.addEventListener('click', () => openProofDetailModal(node));
    }
    safeTypeset([panel]);
}

// ==========================================
// 8b. On-Demand Detailed Derivation & Reduction Witness Proof Engine
// ==========================================
function max_consecutive_ones(word) {
    let best = 0, cur = 0;
    for (let ch of word) {
        if (ch === '1') { cur++; if (cur > best) best = cur; }
        else cur = 0;
    }
    return best;
}

function explain_non_reduction(alpha, beta) {
    if (alpha.length > beta.length) {
        return `Length obstruction: \\(|\\alpha| = ${alpha.length} > ${beta.length} = |\\beta|\\) (word reduction cannot shorten a word).`;
    }
    let onesA = (alpha.match(/1/g) || []).length;
    let onesB = (beta.match(/1/g) || []).length;
    if (onesA > onesB) {
        return `Insufficient \\(1\\)s: \\(\\alpha\\) has ${onesA} ones while \\(\\beta\\) has only ${onesB} (every \\(1\\) in \\(\\alpha\\) must map to \\(1\\) in \\(\\beta\\)).`;
    }
    if (alpha[0] === '1' && beta[0] === '0') {
        return `Leading letter mismatch: since \\(u_1 \\neq \\varepsilon\\), the leading \\(1\\) of \\(\\alpha\\) must align with the leading \\(0\\) of \\(\\beta\\), but \\(1 \\not\\le_{\\mathsf{C}} 0\\).`;
    }
    if (alpha[alpha.length - 1] === '1' && beta[beta.length - 1] === '0') {
        return `Trailing \\(1\\) obstruction: \\(\\varepsilon\\) cannot follow \\(1\\), so the final \\(1\\) of \\(\\alpha\\) must align with the final \\(0\\) of \\(\\beta\\), but \\(1 \\not\\le_{\\mathsf{C}} 0\\).`;
    }
    let runA = max_consecutive_ones(alpha);
    let runB = max_consecutive_ones(beta);
    if (runA > runB) {
        return `Consecutive \\(1\\)-block obstruction: \\(\\alpha\\) contains <code>${'1'.repeat(runA)}</code> (length ${runA}), whereas \\(\\beta\\) has at most ${runB} consecutive \\(1\\)${runB === 1 ? '' : 's'} — since \\(\\varepsilon\\) cannot follow \\(1\\), adjacent \\(1\\)s must stay adjacent.`;
    }
    return `Alignment obstruction: no valid tuple \\(\\mathbf{u} \\in \\mathsf{U}(\\alpha)\\) (with \\(u_1 \\neq \\varepsilon\\) and no \\(\\varepsilon\\) after \\(1\\)) satisfies \\(\\mathbf{u} \\le_{\\mathsf{C}} \\mathbf{c}_\\beta\\).`;
}

// Exact DP witness backtracker matching is_reduction(alpha, beta):
// Returns { ok: true, tuple: ['0'|'1'|'ε', ...] } or { ok: false, reason: string }
function find_reduction_witness(alpha, beta) {
    let m = alpha.length;
    let n = beta.length;
    if (m > n) return { ok: false, reason: explain_non_reduction(alpha, beta) };

    let strideB = (n + 1) * 3;
    let total = (m + 1) * strideB;
    let memo = new Int8Array(total).fill(-1);
    let choice = new Int8Array(total).fill(0); // 1 = exact match, 2 = 0 <_C 1, 3 = eps

    function solve(a_idx, b_idx, last_type) {
        let key = a_idx * strideB + b_idx * 3 + last_type;
        if (memo[key] !== -1) return memo[key] === 1;

        if (b_idx === n) {
            let ok = (a_idx === m);
            memo[key] = ok ? 1 : 0;
            return ok;
        }

        // Priority 1: exact character match
        if (a_idx < m && alpha[a_idx] === beta[b_idx]) {
            let next_type = (alpha[a_idx] === '1') ? 2 : 1;
            if (solve(a_idx + 1, b_idx + 1, next_type)) {
                memo[key] = 1;
                choice[key] = 1;
                return true;
            }
        }
        // Priority 2: promote 0 <_C 1
        if (a_idx < m && alpha[a_idx] === '0' && beta[b_idx] === '1') {
            if (solve(a_idx + 1, b_idx + 1, 1)) {
                memo[key] = 1;
                choice[key] = 2;
                return true;
            }
        }
        // Priority 3: assign epsilon (allowed iff b_idx > 0 and last_type !== 2)
        if (b_idx > 0 && last_type !== 2) {
            if (solve(a_idx, b_idx + 1, 0)) {
                memo[key] = 1;
                choice[key] = 3;
                return true;
            }
        }

        memo[key] = 0;
        return false;
    }

    if (!solve(0, 0, 0)) {
        return { ok: false, reason: explain_non_reduction(alpha, beta) };
    }

    let tuple = [];
    let a_idx = 0, b_idx = 0, last_type = 0;
    while (b_idx < n) {
        let key = a_idx * strideB + b_idx * 3 + last_type;
        let ch = choice[key];
        if (ch === 1 || ch === 2) {
            tuple.push(alpha[a_idx]);
            last_type = (alpha[a_idx] === '1') ? 2 : 1;
            a_idx++;
            b_idx++;
        } else {
            tuple.push('ε');
            last_type = 0;
            b_idx++;
        }
    }
    return { ok: true, tuple };
}

// Reconstruct exact 1-position substitutions producing targetWord from baseWord using replacerSources
function find_word_replacement_derivation(baseWord, targetWord, replacerSources) {
    if (baseWord === targetWord) {
        return {
            baseWord,
            targetWord,
            unchanged: true,
            segments: [{ type: 'keep', text: baseWord }],
            replacedOnes: []
        };
    }

    // Build flat replacer candidates list: [{ word, sourceLabel }]
    let candidates = [];
    let seenCand = new Set();
    for (let src of replacerSources) {
        for (let rw of src.words) {
            let ck = rw + '|' + src.label;
            if (!seenCand.has(ck)) {
                seenCand.add(ck);
                candidates.push({ word: rw, sourceLabel: src.label });
            }
        }
    }

    let m = baseWord.length;
    let n = targetWord.length;
    let dead = new Set();

    function dfs(bi, ti, oneNum) {
        if (bi === m) return ti === n ? [] : null;
        if (ti > n) return null;
        let stateKey = (bi << 12) | ti;
        if (dead.has(stateKey)) return null;

        let ch = baseWord[bi];
        if (ch === '0') {
            if (ti < n && targetWord[ti] === '0') {
                let rest = dfs(bi + 1, ti + 1, oneNum);
                if (rest !== null) return [{ type: 'zero', text: '0' }, ...rest];
            }
            dead.add(stateKey);
            return null;
        }

        // ch === '1': try keeping '1' first, then trying each replacer word matching at targetWord[ti..]
        if (ti < n && targetWord[ti] === '1') {
            let rest = dfs(bi + 1, ti + 1, oneNum + 1);
            if (rest !== null) return [{ type: 'one_keep', text: '1', oneNum }, ...rest];
        }
        for (let cand of candidates) {
            if (targetWord.startsWith(cand.word, ti)) {
                let rest = dfs(bi + 1, ti + cand.word.length, oneNum + 1);
                if (rest !== null) {
                    return [{ type: 'one_rep', text: cand.word, sourceLabel: cand.sourceLabel, oneNum }, ...rest];
                }
            }
        }
        dead.add(stateKey);
        return null;
    }

    let rawSegs = dfs(0, 0, 1);
    if (!rawSegs) return null;

    // Merge consecutive 'zero' / 'one_keep' segments for crisp display
    let merged = [];
    let replacedOnes = [];
    for (let seg of rawSegs) {
        if (seg.type === 'one_rep') {
            replacedOnes.push({ oneNum: seg.oneNum, word: seg.text, sourceLabel: seg.sourceLabel });
            merged.push({ type: 'rep', text: seg.text, sourceLabel: seg.sourceLabel, oneNum: seg.oneNum });
        } else {
            if (merged.length > 0 && merged[merged.length - 1].type === 'keep') {
                merged[merged.length - 1].text += seg.text;
            } else {
                merged.push({ type: 'keep', text: seg.text });
            }
        }
    }
    return {
        baseWord,
        targetWord,
        unchanged: replacedOnes.length === 0,
        segments: merged,
        replacedOnes
    };
}

function getAllKnownSetsById() {
    let map = {};
    for (let i = 0; i < lastComputedP.length; i++) {
        let b = lastComputedP[i];
        let id = b.node_id || `G${i + 1}`;
        let sIdx = lastComputedE.findIndex(s => s.join(',') === b.join(','));
        map[id] = {
            id,
            label: sIdx !== -1 ? `\\Gamma_{${i + 1}}` : `\\Gamma_{${i + 1}}`,
            displayLabel: sIdx !== -1 ? `\\Gamma_{${i + 1}} \\equiv S_{${sIdx + 1}}` : `\\Gamma_{${i + 1}}`,
            words: b
        };
    }
    for (let j = 0; j < lastComputedE.length; j++) {
        let s = lastComputedE[j];
        let id = s.node_id || `S${j + 1}`;
        if (!map[id]) {
            map[id] = {
                id,
                label: `S_{${j + 1}}`,
                displayLabel: `S_{${j + 1}}`,
                words: s
            };
        }
    }
    for (let entry of lastCheckedLog) {
        if (entry.node_id && !map[entry.node_id]) {
            let eIdx = lastComputedE.findIndex(s => canonical_words(s).join(',') === canonical_words(entry.words || []).join(','));
            map[entry.node_id] = {
                id: entry.node_id,
                label: eIdx !== -1 ? `S_{${eIdx + 1}}` : (entry.label || entry.node_id),
                displayLabel: eIdx !== -1 ? `S_{${eIdx + 1}}` : (entry.label || entry.node_id),
                words: entry.words || []
            };
        }
    }
    return map;
}

function buildNodeFromLogEntry(entry) {
    let wkey = canonical_words(entry.words || []).join(',');
    let eIdx = lastComputedE.findIndex(s => canonical_words(s).join(',') === wkey);
    let originType = entry.type === 'Initial Block' ? 'initial' : (entry.type === 'Concatenation' ? 'concatenation' : 'replacement');
    return {
        id: entry.node_id || 'log_entry',
        origin_type: originType,
        set_type: entry.survived ? `${entry.type} (Minimal)` : `Absorbed Candidate (${entry.type})`,
        display_label: eIdx !== -1 ? `S_{${eIdx + 1}}` : (entry.label || 'Candidate'),
        origin_label: entry.label || '',
        survived: !!entry.survived,
        absorbed_by: entry.absorbed_by || '\\mathbb{E}',
        words: entry.words || [],
        step_k: entry.step_k || 1,
        base_parent_id: entry.base_parent_id || (entry.parent_ids && entry.parent_ids[0]) || null,
        replacer_parent_ids: entry.replacer_parent_ids || [],
        parent_ids: entry.parent_ids || []
    };
}

function renderBaseWordHighlighted(baseWord, replacedOneNums) {
    let repSet = new Set(replacedOneNums);
    let oneCounter = 0;
    let out = '';
    for (let ch of baseWord) {
        if (ch === '1') {
            oneCounter++;
            if (repSet.has(oneCounter)) {
                out += `<span class="deriv-base-one-rep" title="1 #${oneCounter} replaced">1</span>`;
            } else {
                out += '1';
            }
        } else {
            out += ch;
        }
    }
    return `<span class="deriv-base-chip">${out}</span>`;
}

function renderReplacementDerivationBlock(baseSet, replacerSets, targetWords, headerLatex) {
    // Include replacerSets first, plus baseSet as fallback for self-replacement
    let sources = [...replacerSets];
    if (baseSet && !sources.some(s => s.id === baseSet.id)) {
        sources.push(baseSet);
    }

    let rowsHtml = targetWords.map(w => {
        let deriv = null;
        if (baseSet && baseSet.words) {
            // Prefer exact unchanged match first
            if (baseSet.words.includes(w)) {
                deriv = find_word_replacement_derivation(w, w, sources);
            } else {
                for (let alpha of baseSet.words) {
                    deriv = find_word_replacement_derivation(alpha, w, sources);
                    if (deriv) break;
                }
            }
        }
        if (!deriv) {
            return `<div class="deriv-item"><div class="deriv-word-row"><span class="deriv-result-chip">${w}</span></div></div>`;
        }
        if (deriv.unchanged) {
            return `<div class="deriv-item">
                <div class="deriv-word-row">
                    <span class="deriv-base-chip">${deriv.baseWord}</span>
                    <span>→</span>
                    <span class="deriv-result-chip">${w}</span>
                </div>
                <div class="deriv-note">Kept unchanged from \\(${baseSet.label}\\) (no \\(1\\) replaced).</div>
            </div>`;
        }
        let segsHtml = deriv.segments.map(seg => {
            if (seg.type === 'keep') return `<span class="deriv-seg-keep">${seg.text}</span>`;
            return `<span class="deriv-seg-rep" title="Replaced 1 #${seg.oneNum} using ${seg.sourceLabel}">(${seg.text})</span>`;
        }).join('<span>+</span>');
        let repDesc = deriv.replacedOnes.map(r => `position #${r.oneNum} of \\(1\\) → <code>${r.word}</code> (from \\(${r.sourceLabel}\\))`).join('; ');
        return `<div class="deriv-item">
            <div class="deriv-word-row">
                ${renderBaseWordHighlighted(deriv.baseWord, deriv.replacedOnes.map(r => r.oneNum))}
                <span>→</span>
                ${segsHtml}
                <span>=</span>
                <span class="deriv-result-chip">${w}</span>
            </div>
            <div class="deriv-note">From \\(${baseSet.label}\\): replaced ${repDesc}.</div>
        </div>`;
    }).join('');

    return `
        <div style="margin-bottom:10px;">
            <div style="font-size:0.84rem; font-weight:700; margin-bottom:6px; color:var(--text-secondary);">${headerLatex}</div>
            ${rowsHtml}
        </div>
    `;
}

function renderWitnessGridHtml(alpha, beta, tuple) {
    let n = beta.length;
    let idxCells = '';
    let uCells = '';
    let relCells = '';
    let bCells = '';
    for (let i = 0; i < n; i++) {
        let u = tuple[i];
        let b = beta[i];
        let cls = u === 'ε' ? 'wg-eps' : (u === b ? 'wg-eq' : 'wg-prom');
        let rel = u === b ? '=' : '<';
        idxCells += `<th>${i + 1}</th>`;
        uCells += `<td class="${cls}">${u === 'ε' ? '&varepsilon;' : u}</td>`;
        relCells += `<td class="wg-rel">${rel}</td>`;
        bCells += `<td>${b}</td>`;
    }
    return `
        <div class="witness-grid-wrap">
            <table class="witness-grid">
                <thead><tr><th class="wg-row-label">Pos</th>${idxCells}</tr></thead>
                <tbody>
                    <tr><td class="wg-row-label">\\(\\mathbf{u} \\in \\mathsf{U}(\\alpha)\\)</td>${uCells}</tr>
                    <tr><td class="wg-row-label">\\(\\le_{\\mathsf{C}}\\)</td>${relCells}</tr>
                    <tr><td class="wg-row-label">\\(\\mathbf{c}_{\\beta}\\)</td>${bCells}</tr>
                </tbody>
            </table>
        </div>
    `;
}

function openProofDetailModal(node) {
    let modal = document.getElementById('proof-detail-modal');
    let kickerEl = document.getElementById('proof-modal-kicker');
    let titleEl = document.getElementById('proof-modal-title');
    let subEl = document.getElementById('proof-modal-subtitle');
    let bodyEl = document.getElementById('proof-modal-body');
    if (!modal || !bodyEl || !node) return;

    let knownById = getAllKnownSetsById();
    let targetWords = canonical_words(node.words || []);
    let targetKey = targetWords.join(',');

    kickerEl.textContent = node.set_type || 'Stabilizer Set Detail';
    titleEl.innerHTML = `\\(${node.display_label}\\)`;
    let statusChip = node.survived
        ? `<span style="color:var(--success);font-weight:700;">✅ Minimal in \\(\\mathbb{E}(\\mathcal{P})\\)</span>`
        : `<span style="color:var(--error);font-weight:700;">❌ Absorbed by \\(${node.absorbed_by || '\\mathbb{E}'}\\)</span>`;
    subEl.innerHTML = `Origin: \\(${node.origin_label || 'Initial Block'}\\) · Step \\(k = ${node.step_k || 1}\\) · ${statusChip}`;

    let sections = [];

    // Section 0: Verification-step context callout when node sits in step k = k* + 1
    if (!node.survived && current_stabilizer_meta && current_stabilizer_meta.terminated &&
        node.step_k === current_stabilizer_meta.k_star + 1) {
        let ks = current_stabilizer_meta.k_star;
        sections.push(`
            <div class="proof-verify-callout">
                <strong>ℹ️ Why does Step \\(k = ${node.step_k}\\) appear when termination is certified at \\(k^* = ${ks}\\)?</strong><br>
                Because Step \\(${ks}\\) added at least one new minimal set, the algorithm must execute one verification pass at Step \\(k = k^* + 1 = ${node.step_k}\\) over \\(\\operatorname{RepSet}(A, \\mathbb{E}_{${ks}})\\) to prove that <strong>0 new minimal sets escape</strong>. Every candidate in Step ${node.step_k} (including this one) was absorbed by \\(\\mathbb{E}_{${ks}}\\), which certifies termination at \\(k^* = ${ks}\\).
            </div>
        `);
    }

    // Section 1: Word-by-Word Derivation
    let derivHtml = '';
    if (node.origin_type === 'initial') {
        derivHtml = targetWords.map(w => {
            let zbOk = (targetWords.length === 1) || (w[0] === '0' && w[w.length - 1] === '0');
            return `<div class="deriv-item">
                <div class="deriv-word-row">
                    <span class="deriv-result-chip">${w}</span>
                    <span style="font-family:inherit;font-size:0.82rem;color:var(--text-secondary);">\\(\\operatorname{lm} = ${w[0]},\\; \\operatorname{rm} = ${w[w.length - 1]}\\) · ${zbOk ? '<span style="color:var(--success);font-weight:700;">✔ Zero-bordered OK</span>' : '<span style="color:var(--error);font-weight:700;">✖ Non-zero border</span>'}</span>
                </div>
            </div>`;
        }).join('');
    } else if (node.origin_type === 'concatenation') {
        let leftSet = node.explicit_base_set || knownById[node.base_parent_id];
        let rightId = (node.replacer_parent_ids && node.replacer_parent_ids[0]) || (node.parent_ids && node.parent_ids[1]);
        let rightSet = (node.explicit_replacer_sets && node.explicit_replacer_sets[0]) || knownById[rightId];
        derivHtml = targetWords.map(w => {
            let foundPair = null;
            if (leftSet && rightSet) {
                for (let u of leftSet.words) {
                    for (let v of rightSet.words) {
                        if (u + v === w) { foundPair = [u, v]; break; }
                    }
                    if (foundPair) break;
                }
            }
            if (foundPair) {
                return `<div class="deriv-item">
                    <div class="deriv-word-row">
                        <span class="deriv-seg-left">${foundPair[0]}</span>
                        <span>·</span>
                        <span class="deriv-seg-right">${foundPair[1]}</span>
                        <span>=</span>
                        <span class="deriv-result-chip">${w}</span>
                    </div>
                    <div class="deriv-note">Concatenated \\(${foundPair[0]} \\in ${leftSet.label}\\) with \\(${foundPair[1]} \\in ${rightSet.label}\\).</div>
                </div>`;
            }
            return `<div class="deriv-item"><div class="deriv-word-row"><span class="deriv-result-chip">${w}</span></div></div>`;
        }).join('');
    } else {
        // Replacement derivation (primary origin + any distinct alternative origin from checked log)
        let baseSet = node.explicit_base_set || knownById[node.base_parent_id];
        let replSets = (node.explicit_replacer_sets && node.explicit_replacer_sets.length > 0)
            ? node.explicit_replacer_sets
            : (node.replacer_parent_ids || []).map(id => knownById[id]).filter(Boolean);
        let replLabelStr = replSets.length > 0 ? replSets.map(s => s.label).join(', ') : (baseSet ? baseSet.label : '');
        let primaryHeader = baseSet
            ? `Primary derivation via \\(\\operatorname{RepSet}(${baseSet.label}, \\{${replLabelStr}\\})\\) (Step \\(k = ${node.step_k}\\)):`
            : `Derivation via \\(${node.origin_label}\\):`;
        derivHtml += renderReplacementDerivationBlock(baseSet, replSets, targetWords, primaryHeader);

        // Check for alternative distinct derivations producing the exact same word set in lastCheckedLog
        let seenDerivSig = new Set([`${node.base_parent_id || ''}|${(node.replacer_parent_ids || []).join(',')}`]);
        let altCount = 0;
        for (let entry of lastCheckedLog) {
            if (altCount >= 2) break;
            if (entry.type !== 'Replacement') continue;
            if (canonical_words(entry.words || []).join(',') !== targetKey) continue;
            let sig = `${entry.base_parent_id || ''}|${(entry.replacer_parent_ids || []).join(',')}`;
            if (seenDerivSig.has(sig)) continue;
            seenDerivSig.add(sig);
            let altBase = knownById[entry.base_parent_id];
            let altRepls = (entry.replacer_parent_ids || []).map(id => knownById[id]).filter(Boolean);
            if (!altBase) continue;
            altCount++;
            let altReplStr = altRepls.length > 0 ? altRepls.map(s => s.label).join(', ') : altBase.label;
            let altHeader = `Alternative derivation also generating the exact same set via \\(\\operatorname{RepSet}(${altBase.label}, \\{${altReplStr}\\})\\) (Step \\(k = ${entry.step_k}\\)):`;
            derivHtml += renderReplacementDerivationBlock(altBase, altRepls, targetWords, altHeader);
        }
    }

    sections.push(`
        <div class="proof-section">
            <h4 class="proof-section-title">🧩 1. Word-by-Word Derivation</h4>
            ${derivHtml}
        </div>
    `);

    // Section 2: Exact Reduction Witness Proof (every S_j in E that reduces this node)
    let reducers = [];
    let nonReducers = [];
    for (let idx = 0; idx < lastComputedE.length; idx++) {
        let s = lastComputedE[idx];
        let sWords = canonical_words(s);
        if (sWords.join(',') === targetKey) continue;
        let sLabel = s.origin_type === 'initial' ? `${s.origin_label} \\equiv S_{${idx + 1}}` : `S_{${idx + 1}}`;
        let sShort = s.origin_type === 'initial' ? s.origin_label : `S_{${idx + 1}}`;
        if (set_ll(sWords, targetWords)) {
            reducers.push({ idx, label: sLabel, shortLabel: sShort, words: sWords });
        } else {
            nonReducers.push({ idx, label: sLabel, shortLabel: sShort, words: sWords });
        }
    }

    if (reducers.length > 0) {
        let witnessCardsHtml = reducers.map(red => {
            let pairsHtml = red.words.map(alpha => {
                // Pick best beta in targetWords: exact match first, else shortest reducible word
                let chosenBeta = targetWords.includes(alpha)
                    ? alpha
                    : targetWords.filter(b => is_reduction(alpha, b)).sort((a, b) => a.length - b.length)[0];
                let wit = find_reduction_witness(alpha, chosenBeta);
                let gridHtml = wit.ok ? renderWitnessGridHtml(alpha, chosenBeta, wit.tuple) : '';
                let tupleLatex = wit.ok ? `(${wit.tuple.map(c => c === 'ε' ? '\\varepsilon' : c).join(', ')})` : '';
                let exactTag = alpha === chosenBeta ? ' <span style="color:var(--success);font-weight:600;">(identical)</span>' : '';
                return `
                    <div class="witness-pair">
                        <div class="witness-pair-label">
                            • For \\(\\alpha = \\texttt{${alpha}} \\in ${red.shortLabel}\\), choose \\(\\beta = \\texttt{${chosenBeta}}\\) in this set${exactTag}:
                            <span style="color:var(--text-secondary);">\\(\\mathbf{u} = ${tupleLatex} \\le_{\\mathsf{C}} \\mathbf{c}_{\\beta}\\)</span>
                        </div>
                        ${gridHtml}
                    </div>
                `;
            }).join('');

            return `
                <div class="witness-card">
                    <div class="witness-header">
                        <span style="color:var(--success);">✔ Proof that \\(${red.label} \\ll ${node.display_label}\\):</span>
                        <span style="font-weight:400;font-size:0.8rem;color:var(--text-secondary);">every \\(\\alpha \\in ${red.shortLabel}\\) has some \\(\\beta\\) here with \\(\\alpha \\le \\beta\\)</span>
                    </div>
                    ${pairsHtml}
                </div>
            `;
        }).join('');

        sections.push(`
            <div class="proof-section">
                <h4 class="proof-section-title">📐 2. Exact Reduction Witness Proof (\\(\\mathbf{u} \\le_{\\mathsf{C}} \\mathbf{c}_\\beta\\))</h4>
                ${witnessCardsHtml}
            </div>
        `);
    } else {
        sections.push(`
            <div class="proof-section">
                <h4 class="proof-section-title">🏆 2. Minimality Certification</h4>
                <div class="deriv-item" style="font-size:0.86rem;line-height:1.55;">
                    No other set in \\(\\mathbb{E}(\\mathcal{P})\\) reduces this set under \\(\\ll\\), so it survives as a <strong>minimal element of \\(\\mathbb{E}(\\mathcal{P})\\)</strong>.
                </div>
            </div>
        `);
    }

    // Section 3: Why other minimal sets in E do NOT reduce this node
    if (nonReducers.length > 0) {
        let nonRedHtml = nonReducers.map(nr => {
            let obstructingWords = nr.words.filter(alpha => !targetWords.some(beta => is_reduction(alpha, beta)));
            let details = obstructingWords.slice(0, 2).map(alpha => {
                let perBeta = targetWords.slice(0, 3).map(beta => {
                    let reason = explain_non_reduction(alpha, beta);
                    return `<li>vs. <code>${beta}</code>: ${reason}</li>`;
                }).join('');
                let moreNote = targetWords.length > 3 ? `<li>…and ${targetWords.length - 3} more word(s) in this set also fail to reduce <code>${alpha}</code>.</li>` : '';
                return `<div style="margin-top:4px;">Word <code>${alpha}</code> \\(\\in ${nr.shortLabel}\\) cannot be reduced by any word here:<ul class="nonred-reason-list">${perBeta}${moreNote}</ul></div>`;
            }).join('');
            return `
                <div class="nonred-item">
                    <div><strong>\\(${nr.label} \\not\\ll ${node.display_label}\\)</strong></div>
                    ${details}
                </div>
            `;
        }).join('');

        sections.push(`
            <div class="proof-section">
                <h4 class="proof-section-title">🚫 3. Why Other Minimal Sets Do NOT Reduce This Set</h4>
                ${nonRedHtml}
            </div>
        `);
    }

    bodyEl.innerHTML = sections.join('');
    modal.classList.remove('hidden');
    safeTypeset([modal]);
}

function closeProofDetailModal() {
    let modal = document.getElementById('proof-detail-modal');
    if (modal) modal.classList.add('hidden');
}

// ==========================================
// 8c. Complete Operation-Grouped RepSet Explorer (3rd Diagram Mode: 'groups')
// ==========================================
function toSubscriptDigits(num) {
    const subs = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
    return String(num).split('').map(c => subs[c] || c).join('');
}

function countOnesInWords(words) {
    let total = 0;
    for (let w of words) {
        for (let ch of w) if (ch === '1') total++;
    }
    return total;
}

function formatBigCount(bigVal) {
    if (typeof bigVal === 'bigint') {
        let s = bigVal.toString();
        if (s.length <= 9) return Number(bigVal).toLocaleString();
        return s.slice(0, 1) + '.' + s.slice(1, 3) + '×10^' + (s.length - 1);
    }
    return Number(bigVal).toLocaleString();
}

function getSetMetadataForGroups(wordsArr) {
    let key = canonical_words(wordsArr).join(',');
    let pIdx = lastComputedP.findIndex(b => canonical_words(b).join(',') === key);
    let eIdx = lastComputedE.findIndex(s => canonical_words(s).join(',') === key);
    if (pIdx !== -1) {
        let sub = toSubscriptDigits(pIdx + 1);
        return {
            key,
            shortSym: `Γ${sub}`,
            latexSym: `\\Gamma_{${pIdx + 1}}`,
            displaySym: eIdx !== -1 ? `Γ${sub} ≡ S${toSubscriptDigits(eIdx + 1)}` : `Γ${sub}`,
            displayLatex: eIdx !== -1 ? `\\Gamma_{${pIdx + 1}} \\equiv S_{${eIdx + 1}}` : `\\Gamma_{${pIdx + 1}}`,
            stepTag: 'Init',
            step_k: 0,
            eIdx,
            pIdx
        };
    }
    if (eIdx !== -1) {
        let sObj = lastComputedE[eIdx];
        let sub = toSubscriptDigits(eIdx + 1);
        return {
            key,
            shortSym: `S${sub}`,
            latexSym: `S_{${eIdx + 1}}`,
            displaySym: `S${sub}`,
            displayLatex: `S_{${eIdx + 1}}`,
            stepTag: `Step ${sObj.step_k || 1}`,
            step_k: sObj.step_k || 1,
            eIdx,
            pIdx: -1
        };
    }
    // Check if it was a Step 1 concatenation
    if (wordsArr.origin_type === 'concatenation' && wordsArr.origin_label) {
        let m = wordsArr.origin_label.match(/\\Gamma_\{(\d+)\}\s*\\cdot\s*\\Gamma_\{(\d+)\}/);
        if (m) {
            return {
                key,
                shortSym: `Γ${toSubscriptDigits(m[1])}·Γ${toSubscriptDigits(m[2])}`,
                latexSym: `\\Gamma_{${m[1]}} \\cdot \\Gamma_{${m[2]}}`,
                displaySym: `Γ${toSubscriptDigits(m[1])}·Γ${toSubscriptDigits(m[2])}`,
                displayLatex: `\\Gamma_{${m[1]}} \\cdot \\Gamma_{${m[2]}}`,
                stepTag: 'Step 1',
                step_k: 1,
                eIdx: -1,
                pIdx: -1
            };
        }
    }
    let sk = wordsArr.step_k || 1;
    return {
        key,
        shortSym: `T(k=${sk})`,
        latexSym: `T^{(${sk})}`,
        displaySym: `T(k=${sk})`,
        displayLatex: `T^{(${sk})}`,
        stepTag: `Step ${sk}`,
        step_k: sk,
        eIdx: -1,
        pIdx: -1
    };
}

// Generate all (or up to cap) exact sets in RepSet(A, {B})
function enumerateSingleRepSetGroup(A_words, B_words, ENUM_CAP = 128, SAMPLE_CAP = 64) {
    let wordsA = canonical_words(A_words);
    let wordsB = canonical_words(B_words);
    let c1 = countOnesInWords(wordsA);
    let exactCombBig = 1n << BigInt(c1);

    // Helper: materialize word set from a bitmask (array of 0/1 flags for each '1' position across wordsA)
    function buildSetFromMask(flags) {
        let out = new Set();
        let flagPos = 0;
        for (let alpha of wordsA) {
            let cur = [''];
            for (let ch of alpha) {
                if (ch === '0') {
                    cur = cur.map(w => w + '0');
                } else {
                    let useB = flags[flagPos++] === 1;
                    if (!useB) {
                        cur = cur.map(w => w + '1');
                    } else {
                        let nxt = new Set();
                        for (let pre of cur) {
                            for (let bw of wordsB) nxt.add(pre + bw);
                        }
                        cur = Array.from(nxt);
                    }
                }
            }
            for (let w of cur) out.add(w);
        }
        return Array.from(out).sort();
    }

    let seen = new Map();
    let truncated = false;

    if (exactCombBig <= BigInt(ENUM_CAP)) {
        let total = Number(exactCombBig);
        // Enumerate in order of increasing Hamming weight (0 replacements -> 1 -> 2 -> ...) for readability
        let masks = [];
        for (let m = 0; m < total; m++) {
            let wt = 0;
            let flags = new Array(c1);
            for (let b = 0; b < c1; b++) {
                let bit = (m >> b) & 1;
                flags[b] = bit;
                wt += bit;
            }
            masks.push({ wt, flags });
        }
        masks.sort((a, b) => a.wt - b.wt);
        for (let item of masks) {
            let ws = buildSetFromMask(item.flags);
            let k = ws.join(',');
            if (!seen.has(k)) seen.set(k, { words: ws, replCount: item.wt });
        }
    } else {
        truncated = true;
        // Weight 0 (base), Weight 1 (all single-1 replacements), Weight 2 (pairs), up to SAMPLE_CAP
        let zeroFlags = new Array(c1).fill(0);
        let baseWs = buildSetFromMask(zeroFlags);
        seen.set(baseWs.join(','), { words: baseWs, replCount: 0 });

        for (let i = 0; i < c1 && seen.size < SAMPLE_CAP; i++) {
            let flags = new Array(c1).fill(0);
            flags[i] = 1;
            let ws = buildSetFromMask(flags);
            let k = ws.join(',');
            if (!seen.has(k)) seen.set(k, { words: ws, replCount: 1 });
        }
        for (let i = 0; i < c1 && seen.size < SAMPLE_CAP; i++) {
            for (let j = i + 1; j < c1 && seen.size < SAMPLE_CAP; j++) {
                let flags = new Array(c1).fill(0);
                flags[i] = 1;
                flags[j] = 1;
                let ws = buildSetFromMask(flags);
                let k = ws.join(',');
                if (!seen.has(k)) seen.set(k, { words: ws, replCount: 2 });
            }
        }
        // All-ones replacement as well
        if (seen.size < SAMPLE_CAP) {
            let allFlags = new Array(c1).fill(1);
            let ws = buildSetFromMask(allFlags);
            let k = ws.join(',');
            if (!seen.has(k)) seen.set(k, { words: ws, replCount: c1 });
        }
    }

    return {
        exactCombBig,
        truncated,
        entries: Array.from(seen.values())
    };
}

// Generate strictly mixed sets in RepSet(A, Y_list) using >= 2 distinct replacers from Y_list
function enumerateMixedRepSetGroup(A_words, Y_list, newKeySet, baseIsNew, ENUM_CAP = 128, SAMPLE_CAP = 64) {
    let wordsA = canonical_words(A_words);
    let c1 = countOnesInWords(wordsA);
    let rCount = Y_list.length;
    if (c1 < 2 || rCount < 2) {
        return { exactCombBig: 0n, truncated: false, entries: [] };
    }

    // Exact strictly-mixed combination count:
    // All combinations with Y_list: (r + 1)^c1
    // Single-or-zero replacer combinations: 1 + r * (2^c1 - 1)
    let bigPow = (base, exp) => {
        let res = 1n, b = BigInt(base);
        for (let i = 0; i < exp; i++) res *= b;
        return res;
    };
    let allMixedAll = bigPow(rCount + 1, c1) - (1n + BigInt(rCount) * (bigPow(2, c1) - 1n));
    let exactCombBig = allMixedAll;
    if (!baseIsNew && newKeySet && newKeySet.size > 0) {
        // Subtract strictly-mixed combinations that ONLY use old replacers
        let oldCount = Y_list.filter(Y => !newKeySet.has(canonical_words(Y).join(','))).length;
        let oldMixed = oldCount >= 2 ? (bigPow(oldCount + 1, c1) - (1n + BigInt(oldCount) * (bigPow(2, c1) - 1n))) : 0n;
        exactCombBig = allMixedAll - oldMixed;
    }
    if (exactCombBig <= 0n) {
        return { exactCombBig: 0n, truncated: false, entries: [] };
    }

    let yWordsList = Y_list.map(Y => canonical_words(Y));
    let yIsNew = Y_list.map(Y => !newKeySet || newKeySet.has(canonical_words(Y).join(',')));

    function buildMixedFromChoices(choices) {
        let out = new Set();
        let pos = 0;
        for (let alpha of wordsA) {
            let cur = [''];
            for (let ch of alpha) {
                if (ch === '0') {
                    cur = cur.map(w => w + '0');
                } else {
                    let choiceIdx = choices[pos++]; // -1 = keep '1', >=0 = Y_list[choiceIdx]
                    if (choiceIdx < 0) {
                        cur = cur.map(w => w + '1');
                    } else {
                        let replWords = yWordsList[choiceIdx];
                        let nxt = new Set();
                        for (let pre of cur) {
                            for (let rw of replWords) nxt.add(pre + rw);
                        }
                        cur = Array.from(nxt);
                    }
                }
            }
            for (let w of cur) out.add(w);
        }
        return Array.from(out).sort();
    }

    let seen = new Map();
    let truncated = false;
    let totalSpace = bigPow(rCount + 1, c1);

    if (totalSpace <= BigInt(ENUM_CAP * 4) && exactCombBig <= BigInt(ENUM_CAP)) {
        let choices = new Array(c1).fill(-1);
        function rec(idx, usedSet) {
            if (idx === c1) {
                if (usedSet.size < 2) return;
                if (!baseIsNew && newKeySet && newKeySet.size > 0) {
                    let hasNew = false;
                    for (let ui of usedSet) if (yIsNew[ui]) { hasNew = true; break; }
                    if (!hasNew) return;
                }
                let ws = buildMixedFromChoices(choices);
                let k = ws.join(',');
                if (!seen.has(k)) {
                    seen.set(k, { words: ws, usedIndices: Array.from(usedSet).sort((a, b) => a - b) });
                }
                return;
            }
            // -1 (keep '1')
            choices[idx] = -1;
            rec(idx + 1, usedSet);
            // each replacer
            for (let r = 0; r < rCount; r++) {
                choices[idx] = r;
                let had = usedSet.has(r);
                usedSet.add(r);
                rec(idx + 1, usedSet);
                if (!had) usedSet.delete(r);
            }
        }
        rec(0, new Set());
    } else {
        truncated = true;
        // Sample clean 2-position strictly-mixed replacements up to SAMPLE_CAP
        for (let i = 0; i < c1 && seen.size < SAMPLE_CAP; i++) {
            for (let j = i + 1; j < c1 && seen.size < SAMPLE_CAP; j++) {
                for (let r1 = 0; r1 < rCount && seen.size < SAMPLE_CAP; r1++) {
                    for (let r2 = 0; r2 < rCount && seen.size < SAMPLE_CAP; r2++) {
                        if (r1 === r2) continue;
                        if (!baseIsNew && newKeySet && newKeySet.size > 0 && !yIsNew[r1] && !yIsNew[r2]) continue;
                        let choices = new Array(c1).fill(-1);
                        choices[i] = r1;
                        choices[j] = r2;
                        let ws = buildMixedFromChoices(choices);
                        let k = ws.join(',');
                        if (!seen.has(k)) {
                            seen.set(k, { words: ws, usedIndices: [r1, r2].sort((a, b) => a - b) });
                        }
                    }
                }
            }
        }
    }

    return {
        exactCombBig,
        truncated,
        entries: Array.from(seen.values())
    };
}

function buildRepSetGroupsGraph(showSelfAndMixed) {
    let P = lastComputedP;
    let E = lastComputedE;
    let meta = current_stabilizer_meta;
    let nodeMap = {};
    let ownerNodeByWordKey = {}; // maps canonical word-set key -> node id in this grouped graph

    let eKeyToIdx = new Map();
    E.forEach((s, idx) => eKeyToIdx.set(canonical_words(s).join(','), idx));

    let snapshots = (meta && meta.step_snapshots && meta.step_snapshots.length > 0)
        ? meta.step_snapshots
        : [{ step_k: 1, sets: E.slice() }];

    let e1KeySet = new Set((snapshots[0] ? snapshots[0].sets : []).map(s => canonical_words(s).join(',')));

    // Helper: classify one generated set W against E, baseKey, and step_k
    function classifyGeneratedSet(words, baseKey, baseMeta, step_k, explicitReplMetaList) {
        let wCanon = canonical_words(words);
        let wkey = wCanon.join(',');
        let isBase = (wkey === baseKey);
        let eIdx = eKeyToIdx.has(wkey) ? eKeyToIdx.get(wkey) : -1;
        let isNewSurvivor = false;
        let existingLabel = null;
        let existingLatex = null;
        let existingStepTag = null;

        if (isBase) {
            existingLabel = baseMeta.shortSym;
            existingLatex = baseMeta.latexSym;
            existingStepTag = baseMeta.stepTag;
        } else if (eIdx !== -1) {
            let sObj = E[eIdx];
            let sMeta = getSetMetadataForGroups(sObj);
            if ((sObj.step_k || 1) === step_k) {
                isNewSurvivor = true;
            }
            existingLabel = sMeta.shortSym;
            existingLatex = sMeta.latexSym;
            existingStepTag = sMeta.stepTag;
        }

        // Find all final E elements strictly reducing (or equal if absorbed) this set
        let reducers = [];
        if (!isNewSurvivor && !isBase && eIdx === -1) {
            for (let idx = 0; idx < E.length; idx++) {
                let sWords = canonical_words(E[idx]);
                if (set_ll(sWords, wCanon)) {
                    let rMeta = getSetMetadataForGroups(E[idx]);
                    reducers.push({
                        eIdx: idx,
                        key: rMeta.key,
                        shortSym: rMeta.shortSym,
                        latexSym: rMeta.latexSym,
                        stepTag: rMeta.stepTag,
                        ownerNodeId: null // populated in post-pass
                    });
                }
            }
        }

        return {
            words: wCanon,
            key: wkey,
            isBase,
            eIdx,
            isNewSurvivor,
            existingLabel,
            existingLatex,
            existingStepTag,
            reducers,
            explicitReplMetaList: explicitReplMetaList || []
        };
    }

    // 1. Lane 0: Initial Blocks
    for (let i = 0; i < P.length; i++) {
        let block = P[i];
        let bMeta = getSetMetadataForGroups(block);
        let id = `GG_init_${i + 1}`;
        ownerNodeByWordKey[bMeta.key] = id;
        let survivedFinal = (bMeta.eIdx !== -1);
        nodeMap[id] = {
            id,
            isGroupNode: false,
            shortTitle: bMeta.displaySym,
            subtitle: block.length <= 2 ? `{${block.join(', ')}}` : `{${block[0]}, … (${block.length})}`,
            kind: survivedFinal ? 'initial_survived' : 'absorbed',
            origin_type: 'initial',
            set_type: survivedFinal ? 'Initial Block (Minimal)' : 'Initial Block (Absorbed)',
            display_label: bMeta.displayLatex,
            origin_label: bMeta.latexSym,
            survived: survivedFinal,
            words: block,
            step_k: 0,
            lane_key: 0,
            base_parent_id: null,
            replacer_parent_ids: [],
            parent_ids: [],
            reducer_node_ids: []
        };
    }

    // 2. Lane 1: Step 1 Concatenations (when |P| >= 2)
    if (P.length >= 2) {
        for (let i = 0; i < P.length; i++) {
            for (let j = 0; j < P.length; j++) {
                if (i === j) continue;
                let leftMeta = getSetMetadataForGroups(P[i]);
                let rightMeta = getSetMetadataForGroups(P[j]);
                let concats = [];
                for (let w1 of P[i]) for (let w2 of P[j]) concats.push(w1 + w2);
                let cWords = canonical_words(concats);
                let cKey = cWords.join(',');
                let id = `GG_cat_${i + 1}_${j + 1}`;
                let eIdx = eKeyToIdx.has(cKey) ? eKeyToIdx.get(cKey) : -1;
                let survivedFinal = (eIdx !== -1 && (E[eIdx].origin_type === 'concatenation'));
                let survivedStep1 = e1KeySet.has(cKey);
                if ((survivedFinal || survivedStep1) && !ownerNodeByWordKey[cKey]) {
                    ownerNodeByWordKey[cKey] = id;
                }

                let item = classifyGeneratedSet(cWords, '', leftMeta, 1, [rightMeta]);
                if (survivedFinal) item.isNewSurvivor = true;

                let primaryRed = item.reducers[0];
                let shortTitle = survivedFinal
                    ? `${leftMeta.shortSym}·${rightMeta.shortSym} ⇒ S${toSubscriptDigits(eIdx + 1)}`
                    : `${leftMeta.shortSym}·${rightMeta.shortSym}`;
                let subtitle = survivedFinal
                    ? `1 set · ★ minimal (S${toSubscriptDigits(eIdx + 1)})`
                    : (survivedStep1 && primaryRed
                        ? `1 set · temp k=1 → ${primaryRed.shortSym}`
                        : (primaryRed ? `1 set · by ${primaryRed.shortSym} [${primaryRed.stepTag}]` : '1 set · absorbed'));

                nodeMap[id] = {
                    id,
                    isGroupNode: true,
                    groupKind: 'concat',
                    shortTitle,
                    subtitle,
                    kind: survivedFinal ? 'concatenation' : 'absorbed',
                    origin_type: 'concatenation',
                    set_type: survivedFinal ? 'Concatenation Group (Survived)' : 'Concatenation Group (Absorbed)',
                    display_label: `${leftMeta.latexSym} \\cdot ${rightMeta.latexSym}`,
                    origin_label: `${leftMeta.latexSym} \\cdot ${rightMeta.latexSym}`,
                    survived: survivedFinal,
                    words: cWords,
                    step_k: 1,
                    lane_key: 1,
                    base_parent_id: ownerNodeByWordKey[leftMeta.key],
                    replacer_parent_ids: [ownerNodeByWordKey[rightMeta.key]].filter(Boolean),
                    parent_ids: [ownerNodeByWordKey[leftMeta.key], ownerNodeByWordKey[rightMeta.key]].filter(Boolean),
                    baseMeta: leftMeta,
                    baseWords: P[i],
                    replacerMetas: [rightMeta],
                    replacerWordsList: [P[j]],
                    exactCombBig: 1n,
                    truncated: false,
                    groupItems: [item],
                    survivorLabels: survivedFinal ? [`S${toSubscriptDigits(eIdx + 1)}`] : [],
                    reducerSummary: [],
                    reducer_node_ids: []
                };
            }
        }
    }

    // 3. Lanes k >= 2: Exact RepSet(A, {B}) and Mixed Groups for each step k up to verification step
    let maxStepToShow = (meta && meta.terminated)
        ? (meta.k_star + 1)
        : (snapshots.length + 1);
    maxStepToShow = Math.min(maxStepToShow, snapshots.length + 1, 8);

    let stepGroupSeq = 0;
    for (let step_k = 2; step_k <= maxStepToShow; step_k++) {
        let prevSnap = snapshots[step_k - 2];
        if (!prevSnap || !prevSnap.sets || prevSnap.sets.length === 0) break;
        let E_prev = prevSnap.sets;
        let prevPrevKeys = step_k >= 3 && snapshots[step_k - 3]
            ? new Set(snapshots[step_k - 3].sets.map(s => canonical_words(s).join(',')))
            : new Set();
        let newKeySet = new Set();
        for (let s of E_prev) {
            let k = canonical_words(s).join(',');
            if (!prevPrevKeys.has(k)) newKeySet.add(k);
        }
        let isVerifyStep = !!(meta && meta.terminated && step_k === meta.k_star + 1);
        let nextSnapKeys = snapshots[step_k - 1]
            ? new Set(snapshots[step_k - 1].sets.map(s => canonical_words(s).join(',')))
            : new Set();

        for (let ai = 0; ai < E_prev.length; ai++) {
            let A = E_prev[ai];
            let aMeta = getSetMetadataForGroups(A);
            let aIsNew = newKeySet.has(aMeta.key);
            let aOwnerId = ownerNodeByWordKey[aMeta.key] || null;

            // (a) Single-replacer groups: RepSet(A, {B})
            for (let bi = 0; bi < E_prev.length; bi++) {
                let B = E_prev[bi];
                let bMeta = getSetMetadataForGroups(B);
                let bIsNew = newKeySet.has(bMeta.key);
                let isSelf = (aMeta.key === bMeta.key);

                // Skip pairs already computed in an earlier step
                if (step_k >= 3 && !aIsNew && !bIsNew) continue;
                // Default hides self-replacements except for single-block partition at k=2
                if (isSelf && !showSelfAndMixed && !(P.length === 1 && step_k === 2)) continue;

                let enumRes = enumerateSingleRepSetGroup(A, B);
                let items = enumRes.entries.map(ent => classifyGeneratedSet(ent.words, aMeta.key, aMeta, step_k, [bMeta]));

                // Guarantee any final survivor born in step_k from this exact pair appears even if truncated
                for (let idx = 0; idx < E.length; idx++) {
                    let s = E[idx];
                    if ((s.step_k || 1) !== step_k || s.origin_type !== 'replacement') continue;
                    let skey = canonical_words(s).join(',');
                    if (items.some(it => it.key === skey)) continue;
                    // Check if s belongs to RepSet(A, {B})
                    let canDerive = canonical_words(s).every(w =>
                        canonical_words(A).some(alpha => !!find_word_replacement_derivation(alpha, w, [{ label: bMeta.latexSym, words: canonical_words(B) }]))
                    );
                    if (canDerive) {
                        items.unshift(classifyGeneratedSet(s, aMeta.key, aMeta, step_k, [bMeta]));
                    }
                }

                // Sort items: new survivors first, then base, then existing E, then absorbed by word length
                items.sort((x, y) => {
                    let rank = it => it.isNewSurvivor ? 0 : (it.isBase ? 1 : (it.eIdx !== -1 ? 2 : 3));
                    let rx = rank(x), ry = rank(y);
                    if (rx !== ry) return rx - ry;
                    return total_word_len(x.words) - total_word_len(y.words);
                });

                let newSurvivors = items.filter(it => it.isNewSurvivor);
                stepGroupSeq++;
                let id = `GG_rep_k${step_k}_${stepGroupSeq}`;
                let survLabels = [];
                for (let sv of newSurvivors) {
                    if (!ownerNodeByWordKey[sv.key]) {
                        ownerNodeByWordKey[sv.key] = id;
                    }
                    survLabels.push(sv.existingLabel);
                }
                // Register temp survivors at step_k if any
                for (let it of items) {
                    if (!it.isBase && nextSnapKeys.has(it.key) && !ownerNodeByWordKey[it.key]) {
                        ownerNodeByWordKey[it.key] = id;
                    }
                }

                let hasSurvivor = newSurvivors.length > 0;
                let totalStr = enumRes.truncated
                    ? `${formatBigCount(enumRes.exactCombBig)} combos`
                    : `${items.length} set${items.length !== 1 ? 's' : ''}`;
                let shortTitle = hasSurvivor
                    ? `RepSet(${aMeta.shortSym}, {${bMeta.shortSym}}) ⇒ ${survLabels.join(',')}`
                    : `RepSet(${aMeta.shortSym}, {${bMeta.shortSym}})`;
                let subtitle = hasSurvivor
                    ? `${totalStr} · ★ ${newSurvivors.length} new (${survLabels.join(', ')})`
                    : (isSelf ? `${totalStr} · self (by ${aMeta.shortSym})` : `${totalStr} · 0 new`);

                let bOwnerId = ownerNodeByWordKey[bMeta.key] || null;
                let replIds = (!isSelf && bOwnerId && bOwnerId !== aOwnerId) ? [bOwnerId] : [];
                let parentIds = Array.from(new Set([aOwnerId, ...replIds].filter(Boolean)));

                nodeMap[id] = {
                    id,
                    isGroupNode: true,
                    groupKind: isSelf ? 'repset_self' : 'repset_single',
                    shortTitle,
                    subtitle,
                    kind: hasSurvivor ? 'replacement' : 'absorbed',
                    origin_type: 'replacement',
                    set_type: isVerifyStep
                        ? `Verification Group · Step k = ${step_k} (k* = ${meta.k_star})`
                        : (hasSurvivor ? `RepSet Group (Produced ${survLabels.join(', ')})` : (isSelf ? 'Self-Replacement Group (All Absorbed)' : 'RepSet Group (All Absorbed)')),
                    display_label: `\\operatorname{RepSet}(${aMeta.latexSym}, \\{${bMeta.latexSym}\\})`,
                    origin_label: `\\operatorname{RepSet}(${aMeta.latexSym}, \\{${bMeta.latexSym}\\})`,
                    survived: hasSurvivor,
                    words: hasSurvivor ? newSurvivors[0].words : (items[0] ? items[0].words : []),
                    step_k,
                    lane_key: step_k,
                    isVerifyStep,
                    base_parent_id: aOwnerId,
                    replacer_parent_ids: replIds,
                    parent_ids: parentIds,
                    baseMeta: aMeta,
                    baseWords: canonical_words(A),
                    replacerMetas: [bMeta],
                    replacerWordsList: [canonical_words(B)],
                    exactCombBig: enumRes.exactCombBig,
                    truncated: enumRes.truncated,
                    groupItems: items,
                    survivorLabels: survLabels,
                    reducerSummary: [],
                    reducer_node_ids: []
                };
            }

            // (b) Strictly mixed multi-block group: RepSet(A, mixed)
            if (E_prev.length >= 2 && countOnesInWords(A) >= 2) {
                // Check if any final survivor at step_k came from A using >=2 replacers
                let mixedSurvivorsFromA = E.filter(s =>
                    (s.step_k || 1) === step_k &&
                    s.origin_type === 'replacement' &&
                    (s.used_count >= 2 || (s.replacer_parent_ids && s.replacer_parent_ids.length >= 2)) &&
                    (s.base_parent_id === A.node_id || (s.origin_label && s.origin_label.startsWith(`\\operatorname{RepSet}(${A.short_label || A.origin_label},`)))
                );
                if (showSelfAndMixed || mixedSurvivorsFromA.length > 0) {
                    let mixedRes = enumerateMixedRepSetGroup(A, E_prev, newKeySet, aIsNew);
                    if (mixedRes.exactCombBig > 0n) {
                        let yMetas = E_prev.map(Y => getSetMetadataForGroups(Y));
                        let items = mixedRes.entries.map(ent => {
                            let usedMetas = ent.usedIndices.map(ui => yMetas[ui]);
                            return classifyGeneratedSet(ent.words, aMeta.key, aMeta, step_k, usedMetas);
                        });
                        for (let ms of mixedSurvivorsFromA) {
                            let mkey = canonical_words(ms).join(',');
                            if (!items.some(it => it.key === mkey)) {
                                items.unshift(classifyGeneratedSet(ms, aMeta.key, aMeta, step_k, yMetas));
                            }
                        }
                        items.sort((x, y) => {
                            let rank = it => it.isNewSurvivor ? 0 : (it.eIdx !== -1 ? 1 : 2);
                            let rx = rank(x), ry = rank(y);
                            if (rx !== ry) return rx - ry;
                            return total_word_len(x.words) - total_word_len(y.words);
                        });

                        let newSurvivors = items.filter(it => it.isNewSurvivor);
                        stepGroupSeq++;
                        let id = `GG_mix_k${step_k}_${stepGroupSeq}`;
                        let survLabels = [];
                        for (let sv of newSurvivors) {
                            if (!ownerNodeByWordKey[sv.key]) ownerNodeByWordKey[sv.key] = id;
                            survLabels.push(sv.existingLabel);
                        }
                        let hasSurvivor = newSurvivors.length > 0;
                        let totalStr = mixedRes.truncated
                            ? `${formatBigCount(mixedRes.exactCombBig)} mixed`
                            : `${items.length} mixed`;
                        let shortTitle = hasSurvivor
                            ? `RepSet(${aMeta.shortSym}, mixed) ⇒ ${survLabels.join(',')}`
                            : `RepSet(${aMeta.shortSym}, mixed)`;
                        let subtitle = hasSurvivor
                            ? `${totalStr} · ★ ${newSurvivors.length} new (${survLabels.join(', ')})`
                            : `${totalStr} · 0 new`;

                        let allReplOwnerIds = Array.from(new Set(
                            yMetas.map(ym => ownerNodeByWordKey[ym.key]).filter(oid => oid && oid !== aOwnerId)
                        ));
                        let parentIds = Array.from(new Set([aOwnerId, ...allReplOwnerIds].filter(Boolean)));

                        nodeMap[id] = {
                            id,
                            isGroupNode: true,
                            groupKind: 'repset_mixed',
                            shortTitle,
                            subtitle,
                            kind: hasSurvivor ? 'replacement' : 'absorbed',
                            origin_type: 'replacement',
                            set_type: isVerifyStep
                                ? `Mixed Verification Group · Step k = ${step_k}`
                                : (hasSurvivor ? `Mixed RepSet Group (Produced ${survLabels.join(', ')})` : 'Mixed RepSet Group (All Absorbed)'),
                            display_label: `\\operatorname{RepSet}(${aMeta.latexSym}, \\text{mixed } \\mathbb{E}_{${step_k - 1}})`,
                            origin_label: `\\operatorname{RepSet}(${aMeta.latexSym}, \\mathbb{E}_{${step_k - 1}})`,
                            survived: hasSurvivor,
                            words: hasSurvivor ? newSurvivors[0].words : (items[0] ? items[0].words : []),
                            step_k,
                            lane_key: step_k,
                            isVerifyStep,
                            base_parent_id: aOwnerId,
                            replacer_parent_ids: allReplOwnerIds,
                            parent_ids: parentIds,
                            baseMeta: aMeta,
                            baseWords: canonical_words(A),
                            replacerMetas: yMetas,
                            replacerWordsList: E_prev.map(Y => canonical_words(Y)),
                            exactCombBig: mixedRes.exactCombBig,
                            truncated: mixedRes.truncated,
                            groupItems: items,
                            survivorLabels: survLabels,
                            reducerSummary: [],
                            reducer_node_ids: []
                        };
                    }
                }
            }
        }
    }

    // 3b. Consolidate overly wide all-absorbed Verification lanes (> 12 boxes) per Base A for readability
    let verifyStepK = (meta && meta.terminated) ? (meta.k_star + 1) : -1;
    if (verifyStepK >= 2) {
        let verifyNodes = Object.values(nodeMap).filter(nd => nd.isGroupNode && nd.lane_key === verifyStepK && !nd.survived);
        if (verifyNodes.length > 12) {
            let byBase = new Map();
            for (let vnd of verifyNodes) {
                let bk = vnd.baseMeta ? vnd.baseMeta.key : vnd.id;
                if (!byBase.has(bk)) byBase.set(bk, []);
                byBase.get(bk).push(vnd);
                delete nodeMap[vnd.id];
            }
            let vSeq = 0;
            for (let [bk, grpList] of byBase.entries()) {
                vSeq++;
                let first = grpList[0];
                let mergedItems = [];
                let seenItemKeys = new Set();
                let totalExactBig = 0n;
                let anyTrunc = false;
                let allReplIds = new Set();
                let allReplMetas = [];
                let allReplWords = [];
                let seenReplKeys = new Set();

                for (let g of grpList) {
                    totalExactBig += (g.exactCombBig || BigInt((g.groupItems || []).length));
                    if (g.truncated) anyTrunc = true;
                    for (let rid of (g.replacer_parent_ids || [])) allReplIds.add(rid);
                    for (let ri = 0; ri < (g.replacerMetas || []).length; ri++) {
                        let rm = g.replacerMetas[ri];
                        if (!seenReplKeys.has(rm.key)) {
                            seenReplKeys.add(rm.key);
                            allReplMetas.push(rm);
                            allReplWords.push(g.replacerWordsList[ri]);
                        }
                    }
                    for (let it of (g.groupItems || [])) {
                        if (seenItemKeys.has(it.key)) continue;
                        seenItemKeys.add(it.key);
                        // Preserve exact per-item replacer sources for Proof modal
                        it.explicitReplWordsList = g.groupKind === 'repset_mixed'
                            ? g.replacerWordsList
                            : [g.replacerWordsList[0]];
                        it.viaShortTag = g.groupKind === 'repset_mixed'
                            ? 'mixed'
                            : `{${g.replacerMetas[0].shortSym}}`;
                        mergedItems.push(it);
                    }
                }
                let capped = mergedItems.length > 64;
                if (capped) {
                    anyTrunc = true;
                    mergedItems = mergedItems.slice(0, 64);
                }
                let id = `GG_vbase_k${verifyStepK}_${vSeq}`;
                let pairCount = grpList.length;
                let countStr = anyTrunc
                    ? `${formatBigCount(totalExactBig)} combos`
                    : `${mergedItems.length} set${mergedItems.length !== 1 ? 's' : ''}`;
                nodeMap[id] = {
                    id,
                    isGroupNode: true,
                    groupKind: 'repset_verify_base',
                    shortTitle: `RepSet(${first.baseMeta.shortSym}, E${toSubscriptDigits(verifyStepK - 1)})`,
                    subtitle: `${pairCount} groups · ${countStr} · 0 new`,
                    kind: 'absorbed',
                    origin_type: 'replacement',
                    set_type: `Verification Summary · Step k = ${verifyStepK} (k* = ${meta.k_star})`,
                    display_label: `\\operatorname{RepSet}(${first.baseMeta.latexSym}, \\mathbb{E}_{${verifyStepK - 1}})`,
                    origin_label: `\\operatorname{RepSet}(${first.baseMeta.latexSym}, \\mathbb{E}_{${verifyStepK - 1}})`,
                    survived: false,
                    words: mergedItems[0] ? mergedItems[0].words : [],
                    step_k: verifyStepK,
                    lane_key: verifyStepK,
                    isVerifyStep: true,
                    base_parent_id: first.base_parent_id,
                    replacer_parent_ids: Array.from(allReplIds),
                    parent_ids: Array.from(new Set([first.base_parent_id, ...allReplIds].filter(Boolean))),
                    baseMeta: first.baseMeta,
                    baseWords: first.baseWords,
                    replacerMetas: allReplMetas,
                    replacerWordsList: allReplWords,
                    exactCombBig: totalExactBig,
                    truncated: anyTrunc,
                    groupItems: mergedItems,
                    survivorLabels: [],
                    reducerSummary: [],
                    reducer_node_ids: []
                };
            }
        }
    }

    // 4. Post-pass: resolve exact reducer ownerNodeIds and build per-group reducer summaries
    for (let nd of Object.values(nodeMap)) {
        if (!nd.isGroupNode || !nd.groupItems) continue;
        let summaryMap = new Map();
        for (let item of nd.groupItems) {
            if (!item.reducers || item.reducers.length === 0) continue;
            for (let red of item.reducers) {
                red.ownerNodeId = ownerNodeByWordKey[red.key] || null;
            }
            // Count primary reducer (first E element reducing this item) in summary
            let primary = item.reducers[0];
            if (!summaryMap.has(primary.eIdx)) {
                summaryMap.set(primary.eIdx, {
                    eIdx: primary.eIdx,
                    shortSym: primary.shortSym,
                    latexSym: primary.latexSym,
                    stepTag: primary.stepTag,
                    ownerNodeId: primary.ownerNodeId,
                    count: 0
                });
            }
            summaryMap.get(primary.eIdx).count++;
        }
        nd.reducerSummary = Array.from(summaryMap.values()).sort((a, b) => b.count - a.count);
        nd.reducer_node_ids = Array.from(new Set(
            nd.reducerSummary.map(r => r.ownerNodeId).filter(oid => oid && oid !== nd.id)
        ));
    }

    return nodeMap;
}

function inspectGroupNode(node, activeFilter = 'all') {
    let panel = document.getElementById('node-inspector-panel');
    if (!panel || !node) return;
    if (!node.isGroupNode) {
        inspectNode(node);
        return;
    }

    let items = node.groupItems || [];
    let survItems = items.filter(it => it.isNewSurvivor);
    let baseItems = items.filter(it => it.isBase);
    let absItems = items.filter(it => !it.isNewSurvivor && !it.isBase);

    let filteredItems = activeFilter === 'survived' ? survItems
        : (activeFilter === 'absorbed' ? absItems : items);

    let totalLabel = node.truncated
        ? `Exact: ${formatBigCount(node.exactCombBig)} (${items.length} shown)`
        : `Total: ${items.length} set${items.length !== 1 ? 's' : ''}`;

    let reducerChipsHtml = '';
    if (node.reducerSummary && node.reducerSummary.length > 0) {
        let chips = node.reducerSummary.map(r => {
            let canJump = r.ownerNodeId && currentDiagramState && currentDiagramState.nodeMap[r.ownerNodeId];
            return `<button type="button" class="group-reducer-chip" data-jump-node="${canJump ? r.ownerNodeId : ''}" title="${canJump ? 'Click to highlight this reducer node in the diagram' : ''}">\\(${r.latexSym}\\) (${r.stepTag}) · ${r.count}</button>`;
        }).join('');
        reducerChipsHtml = `<div class="group-reducers-bar"><strong style="color:var(--text-secondary);">⬇️ Reducers:</strong> ${chips}</div>`;
    } else if (node.groupKind === 'repset_self') {
        reducerChipsHtml = `<div class="group-reducers-bar" style="color:var(--text-secondary);">ℹ️ Self-replacement: every set satisfies \\(${node.baseMeta.latexSym} \\ll W\\).</div>`;
    }

    let verifyNoteHtml = node.isVerifyStep
        ? `<div style="margin-top:8px;padding:6px 9px;border-radius:7px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;font-size:0.76rem;line-height:1.45;">ℹ️ <strong>Verification step \\(k=${node.step_k}\\):</strong> tests new pairs after Step ${node.step_k - 1}; 0 survivors certifies termination at \\(k^* = ${node.step_k - 1}\\).</div>`
        : '';

    let rowsHtml = filteredItems.length === 0
        ? `<div style="padding:12px;text-align:center;color:var(--text-secondary);font-size:0.82rem;">No sets in this filter category.</div>`
        : filteredItems.map((it, idx) => {
            let origIdx = items.indexOf(it);
            let statusBadge = '';
            if (it.isNewSurvivor) {
                statusBadge = `<span style="color:var(--success);font-weight:700;">✅ Minimal → \\(${it.existingLatex}\\)</span>`;
            } else if (it.isBase) {
                statusBadge = `<span style="color:#475569;font-weight:600;">= \\(${it.existingLatex}\\) (unchanged · ${it.existingStepTag})</span>`;
            } else if (it.eIdx !== -1) {
                statusBadge = `<span style="color:#0369a1;font-weight:600;">= \\(${it.existingLatex}\\) (existing · ${it.existingStepTag})</span>`;
            } else if (it.reducers && it.reducers.length > 0) {
                let redStr = it.reducers.slice(0, 2).map(r => `\\(${r.latexSym}\\) (${r.stepTag})`).join(', ');
                statusBadge = `<span style="color:var(--error);font-weight:600;">❌ Reduced by ${redStr}</span>`;
            } else {
                statusBadge = `<span style="color:var(--text-secondary);">Evaluated</span>`;
            }

            let wordsText = it.words.length > 4
                ? `{${it.words.slice(0, 4).join(', ')}, … (+${it.words.length - 4})}`
                : `{${it.words.join(', ')}}`;

            let viaTag = it.viaShortTag ? `<span style="font-size:0.7rem;color:#64748b;background:#f1f5f9;padding:1px 5px;border-radius:4px;margin-left:4px;">via ${it.viaShortTag}</span>` : '';

            return `
                <div class="group-set-row ${it.isNewSurvivor ? 'is-survivor' : ''}">
                    <div class="group-set-row-top">
                        <div class="group-set-words"><strong>#${idx + 1}</strong> ${wordsText}${viaTag}</div>
                        <button type="button" class="btn-log-detail btn-group-item-proof" data-item-idx="${origIdx}">🔎 Proof</button>
                    </div>
                    <div class="group-set-meta">${statusBadge}</div>
                </div>
            `;
        }).join('');

    let truncNoteHtml = node.truncated
        ? `<div class="group-trunc-note">⚡ Combinatorial guard: this group has <strong>${formatBigCount(node.exactCombBig)}</strong> exact substitution combinations. All surviving sets plus ${items.length} representative sets are displayed.</div>`
        : '';

    panel.innerHTML = `
        <div style="border-bottom: 1px dashed var(--glass-border); padding-bottom: 10px; margin-bottom: 8px;">
            <span style="font-size:0.72rem; text-transform:uppercase; letter-spacing:0.7px; border: 1px solid var(--glass-border); background:var(--bg-secondary); padding:2px 7px; border-radius:6px; font-weight:700; color:var(--text-secondary);">${node.set_type}</span>
            <h3 style="margin: 8px 0 4px 0; font-size: 1.15rem;">\\(${node.display_label}\\)</h3>
            <div style="font-size: 0.82rem; color: var(--text-secondary);">Step \\(k = ${node.step_k}\\)</div>
            <div class="group-stats-row">
                <span class="group-stat-pill">${totalLabel}</span>
                <span class="group-stat-pill surv">✅ Survived: ${survItems.length}</span>
                ${baseItems.length > 0 ? `<span class="group-stat-pill base">= Base: ${baseItems.length}</span>` : ''}
                <span class="group-stat-pill abs">❌ Absorbed: ${absItems.length}</span>
            </div>
            ${reducerChipsHtml}
            ${verifyNoteHtml}
        </div>
        <div class="group-filter-tabs">
            <button type="button" class="group-filter-btn ${activeFilter === 'all' ? 'active' : ''}" data-filter="all">All (${items.length})</button>
            <button type="button" class="group-filter-btn ${activeFilter === 'survived' ? 'active' : ''}" data-filter="survived">Survived (${survItems.length})</button>
            <button type="button" class="group-filter-btn ${activeFilter === 'absorbed' ? 'active' : ''}" data-filter="absorbed">Absorbed (${absItems.length})</button>
        </div>
        <div class="group-items-list">${rowsHtml}</div>
        ${truncNoteHtml}
    `;

    panel.querySelectorAll('.group-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => inspectGroupNode(node, btn.getAttribute('data-filter')));
    });

    panel.querySelectorAll('.group-reducer-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            let targetId = chip.getAttribute('data-jump-node');
            if (targetId && currentDiagramState && currentDiagramState.nodeMap[targetId]) {
                selectedDiagramNodeId = targetId;
                inspectGroupNode(currentDiagramState.nodeMap[targetId]);
                drawDiagramSvg();
            }
        });
    });

    panel.querySelectorAll('.btn-group-item-proof').forEach(btn => {
        btn.addEventListener('click', () => {
            let idx = parseInt(btn.getAttribute('data-item-idx'), 10);
            let it = items[idx];
            if (!it) return;
            let replSources = [];
            if (node.groupKind === 'concat') {
                replSources = [{ id: 'explicit_right', label: node.replacerMetas[0].latexSym, words: node.replacerWordsList[0] }];
            } else if (node.groupKind === 'repset_verify_base' && it.explicitReplWordsList && it.explicitReplMetaList && it.explicitReplMetaList.length > 0) {
                replSources = it.explicitReplMetaList.map((rm, ri) => ({
                    id: `explicit_vr_${ri}`,
                    label: rm.latexSym,
                    words: it.explicitReplWordsList[ri] || it.explicitReplWordsList[0]
                }));
            } else if (node.groupKind === 'repset_mixed' || node.groupKind === 'repset_verify_base') {
                replSources = node.replacerMetas.map((rm, ri) => ({
                    id: `explicit_r_${ri}`,
                    label: rm.latexSym,
                    words: node.replacerWordsList[ri]
                }));
            } else {
                replSources = [{ id: 'explicit_r_0', label: node.replacerMetas[0].latexSym, words: node.replacerWordsList[0] }];
            }
            let usedReplLatex = (it.explicitReplMetaList && it.explicitReplMetaList.length > 0)
                ? it.explicitReplMetaList.map(m => m.latexSym).join(', ')
                : node.replacerMetas.map(m => m.latexSym).join(', ');
            let synthetic = {
                id: `${node.id}_item_${idx}`,
                origin_type: node.origin_type,
                set_type: it.isNewSurvivor
                    ? `${node.origin_type === 'concatenation' ? 'Concatenation' : 'Replacement'} (Minimal)`
                    : (it.isBase ? 'Unchanged Base Set' : `Absorbed Candidate (${node.origin_type === 'concatenation' ? 'Concatenation' : 'Replacement'})`),
                display_label: it.isNewSurvivor ? it.existingLatex : (it.isBase ? it.existingLatex : node.display_label),
                origin_label: node.origin_type === 'concatenation'
                    ? node.origin_label
                    : `\\operatorname{RepSet}(${node.baseMeta.latexSym}, \\{${usedReplLatex}\\})`,
                survived: it.isNewSurvivor || it.eIdx !== -1,
                absorbed_by: (it.reducers && it.reducers[0]) ? it.reducers[0].latexSym : '\\mathbb{E}',
                words: it.words,
                step_k: node.step_k,
                base_parent_id: node.base_parent_id,
                replacer_parent_ids: node.replacer_parent_ids,
                parent_ids: node.parent_ids,
                explicit_base_set: { id: 'explicit_base', label: node.baseMeta.latexSym, words: node.baseWords },
                explicit_replacer_sets: replSources
            };
            openProofDetailModal(synthetic);
        });
    });

    safeTypeset([panel]);
}

function renderInteractiveDiagram(mode) {
    currentGraphMode = mode || 'wqo';
    let container = document.getElementById('network-graph-container');
    if (!container) return;

    let btnWqo = document.getElementById('btn-graph-wqo');
    let btnLin = document.getElementById('btn-graph-lineage');
    let btnGrp = document.getElementById('btn-graph-groups');
    let btnSelfMix = document.getElementById('btn-graph-self-mixed');
    let btnRep = document.getElementById('btn-graph-replacers');
    let btnAbs = document.getElementById('btn-graph-absorbed');
    let legendBar = document.getElementById('diagram-legend-bar');
    let hintText = document.getElementById('diagram-hint-text');

    let isHasse = (currentGraphMode === 'wqo');
    let isLineage = (currentGraphMode === 'lineage');
    let isGroups = (currentGraphMode === 'groups');
    let includeAbsorbed = isHasse ? true : showAbsorbedInLineage;

    if (btnWqo) btnWqo.classList.toggle('active-mode', isHasse);
    if (btnLin) btnLin.classList.toggle('active-mode', isLineage);
    if (btnGrp) btnGrp.classList.toggle('active-mode', isGroups);
    if (btnSelfMix) {
        btnSelfMix.classList.toggle('hidden', !isGroups);
        btnSelfMix.classList.toggle('active-mode', showSelfAndMixedGroups);
    }
    if (btnRep) {
        btnRep.classList.toggle('hidden', isHasse);
        btnRep.classList.toggle('active-mode', showReplacerEdges);
    }
    if (btnAbs) {
        btnAbs.classList.toggle('hidden', !isLineage);
        btnAbs.classList.toggle('active-mode', showAbsorbedInLineage);
    }

    if (legendBar) {
        if (isHasse) {
            legendBar.innerHTML = `
                <span class="legend-item"><span class="legend-swatch" style="background:#f0fdf4;color:#15803d;"></span>Initial Block (Minimal)</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#f5f3ff;color:#6d28d9;"></span>Surviving Concatenation</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#fff7ed;color:#c2610c;"></span>Surviving Replacement</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#f8fafc;color:#64748b;border-style:dashed;"></span>Absorbed Candidate</span>
                <span class="legend-item"><span class="legend-line" style="color:#7A5C3A;"></span>Covering relation (bottom \\(\\prec_{\\ll}\\) top)</span>
            `;
        } else if (isGroups) {
            legendBar.innerHTML = `
                <span class="legend-item"><span class="legend-swatch" style="background:#f0fdf4;color:#15803d;"></span>Initial Block</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#fff7ed;color:#c2610c;"></span>Group with Survivor</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#f8fafc;color:#64748b;border-style:dashed;"></span>Group (All Absorbed)</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#f0f9ff;color:#0284c7;"></span>Reducer Node (on select)</span>
                <span class="legend-item"><span class="legend-line" style="color:#5c3d24;"></span>Base block</span>
                <span class="legend-item"><span class="legend-line dashed" style="color:#c2610c;"></span>Replacer block</span>
            `;
        } else {
            legendBar.innerHTML = `
                <span class="legend-item"><span class="legend-swatch" style="background:#f0fdf4;color:#15803d;"></span>Initial Block</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#f5f3ff;color:#6d28d9;"></span>Concatenation</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#fff7ed;color:#c2610c;"></span>Replacement</span>
                <span class="legend-item"><span class="legend-line" style="color:#5c3d24;"></span>Base block lineage</span>
                <span class="legend-item"><span class="legend-line dashed" style="color:#c2610c;"></span>Replacer block link (shown on select or toggle)</span>
            `;
        }
        safeTypeset([legendBar]);
    }
    if (hintText) {
        hintText.innerHTML = isHasse
            ? '👉 <strong>Hasse Convention:</strong> Minimal stabilizer sets \\(\\mathbb{E}(\\mathcal{P})\\) sit on the <strong>bottom row</strong>; absorbed sets sit above the minimal elements that reduce them. Click any node to highlight its down-set &amp; up-set.'
            : (isGroups
                ? '👉 <strong>RepSet Groups (Complete):</strong> Each box represents one complete operation \\(\\operatorname{RepSet}(A, \\{B\\})\\) with exact set counts. Click any box to inspect <strong>all generated sets</strong>, see which node &amp; step reduced each one (highlighted in blue), and open its exact proof.'
                : '👉 <strong>Step Lineage:</strong> Each horizontal band is one iteration step. Click any node to highlight its exact base &amp; replacer parents and children without visual clutter.');
        safeTypeset([hintText]);
    }

    if (!lastComputedP.length || !lastComputedE.length) return;

    let nodeMap = isGroups ? buildRepSetGroupsGraph(showSelfAndMixedGroups) : buildDiagramNodes(includeAbsorbed);
    let nodesArray = Object.values(nodeMap);
    let edges = [];

    if (isHasse) {
        // Strict transitive reduction (covering edges only: A < B with no C strictly between)
        for (let i = 0; i < nodesArray.length; i++) {
            for (let j = 0; j < nodesArray.length; j++) {
                if (i === j) continue;
                let A = nodesArray[i], B = nodesArray[j];
                if (set_ll(A.words, B.words) && !set_ll(B.words, A.words)) {
                    let isCover = true;
                    for (let k = 0; k < nodesArray.length; k++) {
                        if (k === i || k === j) continue;
                        let C = nodesArray[k];
                        if (set_ll(A.words, C.words) && !set_ll(C.words, A.words) &&
                            set_ll(C.words, B.words) && !set_ll(B.words, C.words)) {
                            isCover = false;
                            break;
                        }
                    }
                    if (isCover) {
                        edges.push({ from: A.id, to: B.id, kind: 'cover' });
                    }
                }
            }
        }
        let bounds = computeFreeseHasseLayout(nodesArray, edges);
        currentDiagramState = {
            mode: 'wqo',
            nodes: nodesArray,
            nodeMap,
            edges,
            bounds,
            panX: 0,
            panY: 0,
            zoom: 1
        };
    } else {
        for (let nd of nodesArray) {
            if (nd.base_parent_id && nodeMap[nd.base_parent_id]) {
                edges.push({ from: nd.base_parent_id, to: nd.id, kind: 'primary' });
            }
            if (nd.replacer_parent_ids && nd.replacer_parent_ids.length > 0) {
                for (let rId of nd.replacer_parent_ids) {
                    if (nodeMap[rId] && rId !== nd.base_parent_id) {
                        edges.push({ from: rId, to: nd.id, kind: 'replacer' });
                    }
                }
            }
        }
        let bounds = computeLineageSwimlaneLayout(nodesArray, edges.filter(e => e.kind === 'primary'), isGroups);
        currentDiagramState = {
            mode: isGroups ? 'groups' : 'lineage',
            nodes: nodesArray,
            nodeMap,
            edges,
            bounds,
            panX: 0,
            panY: 0,
            zoom: 1
        };
    }

    if (!selectedDiagramNodeId || !nodeMap[selectedDiagramNodeId]) {
        let defNode = nodesArray.find(n => n.kind === 'replacement') ||
                      nodesArray.find(n => n.kind === 'concatenation') ||
                      (isGroups ? nodesArray.find(n => n.isGroupNode) : null) ||
                      nodesArray[0];
        if (defNode) {
            selectedDiagramNodeId = defNode.id;
            if (isGroups) inspectGroupNode(defNode);
            else inspectNode(defNode);
        }
    } else {
        if (isGroups) inspectGroupNode(nodeMap[selectedDiagramNodeId]);
        else inspectNode(nodeMap[selectedDiagramNodeId]);
    }

    drawDiagramSvg();
}

function getNodePalette(kind) {
    if (kind === 'initial_survived') {
        return { fill: '#f0fdf4', stroke: '#15803d', titleColor: '#14532d', subColor: '#166534', dash: '' };
    }
    if (kind === 'concatenation') {
        return { fill: '#f5f3ff', stroke: '#6d28d9', titleColor: '#4c1d95', subColor: '#6d28d9', dash: '' };
    }
    if (kind === 'replacement') {
        return { fill: '#fff7ed', stroke: '#c2610c', titleColor: '#7c2d12', subColor: '#9a3412', dash: '' };
    }
    return { fill: '#f8fafc', stroke: '#94a3b8', titleColor: '#475569', subColor: '#64748b', dash: '5 4' };
}

function drawDiagramSvg() {
    let container = document.getElementById('network-graph-container');
    let st = currentDiagramState;
    if (!container || !st) return;

    const NS = 'http://www.w3.org/2000/svg';
    let { bounds, nodes, nodeMap, edges, mode } = st;
    const isGroupsMode = (mode === 'groups');
    const BOX_W = isGroupsMode ? 178 : 132;
    const BOX_H = isGroupsMode ? 52 : 48;

    let selId = selectedDiagramNodeId;

    // Compute focus neighborhood when a node is selected
    let focusNodes = new Set();
    let focusEdges = new Set();
    let reducerHighlightNodes = new Set();
    if (selId && nodeMap[selId]) {
        focusNodes.add(selId);
        if (mode === 'wqo') {
            // Highlight entire down-set and up-set of selId in Hasse diagram!
            let selWords = nodeMap[selId].words;
            for (let nd of nodes) {
                if (set_ll(nd.words, selWords) || set_ll(selWords, nd.words)) {
                    focusNodes.add(nd.id);
                }
            }
            edges.forEach((e, idx) => {
                if (focusNodes.has(e.from) && focusNodes.has(e.to)) {
                    // Only highlight edges that lie on a comparable chain passing through selId
                    let u = nodeMap[e.from].words, v = nodeMap[e.to].words;
                    if ((set_ll(v, selWords) && set_ll(u, selWords)) || (set_ll(selWords, u) && set_ll(selWords, v))) {
                        focusEdges.add(idx);
                    }
                }
            });
        } else {
            // Lineage & Groups: highlight immediate parents (base + replacer) and children of selId
            edges.forEach((e, idx) => {
                if (e.from === selId || e.to === selId) {
                    focusEdges.add(idx);
                    focusNodes.add(e.from);
                    focusNodes.add(e.to);
                }
            });
            // In Groups mode, also highlight every reducer node that absorbed sets inside selId!
            if (isGroupsMode && nodeMap[selId].reducer_node_ids) {
                for (let rid of nodeMap[selId].reducer_node_ids) {
                    if (nodeMap[rid]) {
                        reducerHighlightNodes.add(rid);
                        focusNodes.add(rid);
                    }
                }
            }
        }
    }

    let vbW = bounds.width / st.zoom;
    let vbH = bounds.height / st.zoom;
    let cx = bounds.minX + bounds.width / 2 - st.panX;
    let cy = bounds.minY + bounds.height / 2 - st.panY;
    let vbX = cx - vbW / 2;
    let vbY = cy - vbH / 2;

    let svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.setAttribute('viewBox', `${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`);
    svg.style.display = 'block';
    svg.style.cursor = 'grab';

    // Arrowhead markers for Lineage mode
    let defs = document.createElementNS(NS, 'defs');
    const addMarker = (id, color) => {
        let m = document.createElementNS(NS, 'marker');
        m.setAttribute('id', id);
        m.setAttribute('viewBox', '0 0 10 10');
        m.setAttribute('refX', '8');
        m.setAttribute('refY', '5');
        m.setAttribute('markerWidth', '6');
        m.setAttribute('markerHeight', '6');
        m.setAttribute('orient', 'auto-start-reverse');
        let p = document.createElementNS(NS, 'path');
        p.setAttribute('d', 'M 0 1 L 10 5 L 0 9 z');
        p.setAttribute('fill', color);
        m.appendChild(p);
        defs.appendChild(m);
    };
    addMarker('arrow-primary', '#5c3d24');
    addMarker('arrow-replacer', '#c2610c');
    addMarker('arrow-dim', '#cbd5e1');
    svg.appendChild(defs);

    // 1. Background Swimlanes (Lineage & Groups modes) or Subtle Minimal-Rank Band (Hasse mode)
    if ((mode === 'lineage' || mode === 'groups') && bounds.lanes) {
        let gLanes = document.createElementNS(NS, 'g');
        for (let lane of bounds.lanes) {
            let rect = document.createElementNS(NS, 'rect');
            rect.setAttribute('x', bounds.minX + 8);
            rect.setAttribute('y', (lane.yTop !== undefined ? lane.yTop : lane.y - 44));
            rect.setAttribute('width', bounds.width - 16);
            rect.setAttribute('height', (lane.height !== undefined ? lane.height : 88));
            rect.setAttribute('rx', 10);
            rect.setAttribute('fill', lane.key === 0 ? 'rgba(21, 128, 61, 0.04)' : 'rgba(122, 92, 58, 0.03)');
            rect.setAttribute('stroke', 'rgba(122, 92, 58, 0.12)');
            rect.setAttribute('stroke-width', '1');
            gLanes.appendChild(rect);

            let lbl = document.createElementNS(NS, 'text');
            lbl.setAttribute('x', bounds.minX + 22);
            lbl.setAttribute('y', lane.y + 4);
            lbl.setAttribute('fill', '#6e5233');
            lbl.setAttribute('font-size', '11.5');
            lbl.setAttribute('font-weight', '700');
            lbl.setAttribute('font-family', "'Outfit', sans-serif");
            lbl.textContent = lane.title;
            gLanes.appendChild(lbl);
        }
        svg.appendChild(gLanes);
    } else if (mode === 'wqo' && nodes.length > 0) {
        // Highlight bottom minimal rank band (E(P))
        let minNodes = nodes.filter(nd => nd.rank === 0);
        if (minNodes.length > 0) {
            let y0 = minNodes[0].sy;
            let band = document.createElementNS(NS, 'rect');
            band.setAttribute('x', bounds.minX + 10);
            band.setAttribute('y', y0 - 34);
            band.setAttribute('width', bounds.width - 20);
            band.setAttribute('height', 86);
            band.setAttribute('rx', 12);
            band.setAttribute('fill', 'rgba(21, 128, 61, 0.045)');
            band.setAttribute('stroke', 'rgba(21, 128, 61, 0.22)');
            band.setAttribute('stroke-dasharray', '5 4');
            band.setAttribute('stroke-width', '1');
            svg.appendChild(band);

            let lbl = document.createElementNS(NS, 'text');
            lbl.setAttribute('x', bounds.minX + 22);
            lbl.setAttribute('y', y0 + 42);
            lbl.setAttribute('fill', '#15803d');
            lbl.setAttribute('font-size', '10.5');
            lbl.setAttribute('font-weight', '700');
            lbl.setAttribute('font-family', "'Outfit', sans-serif");
            lbl.textContent = 'Minimal Stabilizer Layer E(P)';
            svg.appendChild(lbl);
        }
    }

    // 2. Edges
    let gEdges = document.createElementNS(NS, 'g');
    edges.forEach((e, idx) => {
        let u = nodeMap[e.from], v = nodeMap[e.to];
        if (!u || !v) return;

        let isFocused = focusEdges.has(idx);
        // In Lineage/Groups mode, hide secondary replacer edges unless toggle is ON or edge touches selected node
        if ((mode === 'lineage' || mode === 'groups') && e.kind === 'replacer' && !showReplacerEdges && !isFocused) {
            return;
        }

        let dimmed = selId && !isFocused;
        if (mode === 'wqo') {
            // Pure Hasse straight covering line from top of lower box to bottom of upper box
            let line = document.createElementNS(NS, 'line');
            line.setAttribute('x1', u.sx.toFixed(1));
            line.setAttribute('y1', (u.sy - BOX_H / 2).toFixed(1));
            line.setAttribute('x2', v.sx.toFixed(1));
            line.setAttribute('y2', (v.sy + BOX_H / 2).toFixed(1));
            line.setAttribute('stroke', isFocused ? '#c2610c' : '#7A5C3A');
            line.setAttribute('stroke-width', isFocused ? '2.6' : '1.8');
            line.setAttribute('stroke-opacity', dimmed ? '0.16' : (isFocused ? '0.95' : '0.68'));
            line.setAttribute('stroke-linecap', 'round');
            gEdges.appendChild(line);
        } else {
            // Smooth top-down cubic Bezier from bottom of parent to top of child
            let x1 = u.sx, y1 = u.sy + BOX_H / 2;
            let x2 = v.sx, y2 = v.sy - BOX_H / 2 - 4;
            let midY = (y1 + y2) / 2;
            let path = document.createElementNS(NS, 'path');
            path.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
            path.setAttribute('fill', 'none');
            let isRep = (e.kind === 'replacer');
            path.setAttribute('stroke', dimmed ? '#cbd5e1' : (isRep ? '#c2610c' : '#5c3d24'));
            path.setAttribute('stroke-width', isFocused ? '2.4' : (isRep ? '1.4' : '1.8'));
            path.setAttribute('stroke-opacity', dimmed ? '0.22' : (isFocused ? '0.95' : (isRep ? '0.55' : '0.72')));
            if (isRep) path.setAttribute('stroke-dasharray', '5 4');
            path.setAttribute('marker-end', dimmed ? 'url(#arrow-dim)' : (isRep ? 'url(#arrow-replacer)' : 'url(#arrow-primary)'));
            gEdges.appendChild(path);
        }
    });
    svg.appendChild(gEdges);

    // 3. Nodes
    let gNodes = document.createElementNS(NS, 'g');
    for (let nd of nodes) {
        let pal = getNodePalette(nd.kind);
        let isSel = (nd.id === selId);
        let isRedHighlight = reducerHighlightNodes.has(nd.id);
        let dimmed = selId && !focusNodes.has(nd.id);

        let g = document.createElementNS(NS, 'g');
        g.style.cursor = 'pointer';
        g.setAttribute('opacity', dimmed ? '0.26' : '1');

        if (isRedHighlight && !isSel) {
            let halo = document.createElementNS(NS, 'rect');
            halo.setAttribute('x', (nd.sx - BOX_W / 2 - 4).toFixed(1));
            halo.setAttribute('y', (nd.sy - BOX_H / 2 - 4).toFixed(1));
            halo.setAttribute('width', BOX_W + 8);
            halo.setAttribute('height', BOX_H + 8);
            halo.setAttribute('rx', '13');
            halo.setAttribute('fill', 'none');
            halo.setAttribute('stroke', '#0284c7');
            halo.setAttribute('stroke-width', '2.4');
            halo.setAttribute('stroke-dasharray', '5 3');
            g.appendChild(halo);
        }

        let rect = document.createElementNS(NS, 'rect');
        rect.setAttribute('x', (nd.sx - BOX_W / 2).toFixed(1));
        rect.setAttribute('y', (nd.sy - BOX_H / 2).toFixed(1));
        rect.setAttribute('width', BOX_W);
        rect.setAttribute('height', BOX_H);
        rect.setAttribute('rx', '10');
        rect.setAttribute('fill', pal.fill);
        rect.setAttribute('stroke', isSel ? '#111111' : (isRedHighlight ? '#0284c7' : pal.stroke));
        rect.setAttribute('stroke-width', isSel ? '2.8' : (isRedHighlight ? '2.2' : '1.8'));
        if (pal.dash && !isSel && !isRedHighlight) rect.setAttribute('stroke-dasharray', pal.dash);
        g.appendChild(rect);

        if (isRedHighlight && !isSel) {
            let badgeW = 54, badgeH = 15;
            let bx = nd.sx + BOX_W / 2 - badgeW - 4;
            let by = nd.sy - BOX_H / 2 - 9;
            let bRect = document.createElementNS(NS, 'rect');
            bRect.setAttribute('x', bx.toFixed(1));
            bRect.setAttribute('y', by.toFixed(1));
            bRect.setAttribute('width', badgeW);
            bRect.setAttribute('height', badgeH);
            bRect.setAttribute('rx', '7');
            bRect.setAttribute('fill', '#0284c7');
            g.appendChild(bRect);

            let bTxt = document.createElementNS(NS, 'text');
            bTxt.setAttribute('x', (bx + badgeW / 2).toFixed(1));
            bTxt.setAttribute('y', (by + 10.5).toFixed(1));
            bTxt.setAttribute('text-anchor', 'middle');
            bTxt.setAttribute('fill', '#ffffff');
            bTxt.setAttribute('font-size', '9');
            bTxt.setAttribute('font-weight', '700');
            bTxt.setAttribute('font-family', "'Outfit', sans-serif");
            bTxt.textContent = 'Reducer';
            g.appendChild(bTxt);
        }

        let maxTitleLen = isGroupsMode ? 24 : 18;
        let maxSubLen = isGroupsMode ? 26 : 18;
        let titleText = nd.shortTitle.length > maxTitleLen ? nd.shortTitle.slice(0, maxTitleLen - 1) + '…' : nd.shortTitle;
        let subText = nd.subtitle.length > maxSubLen ? nd.subtitle.slice(0, maxSubLen - 1) + '…' : nd.subtitle;

        let titleEl = document.createElementNS(NS, 'text');
        titleEl.setAttribute('x', nd.sx.toFixed(1));
        titleEl.setAttribute('y', (nd.sy - 5).toFixed(1));
        titleEl.setAttribute('text-anchor', 'middle');
        titleEl.setAttribute('fill', pal.titleColor);
        titleEl.setAttribute('font-size', isGroupsMode ? '11.6' : '12.5');
        titleEl.setAttribute('font-weight', '700');
        titleEl.setAttribute('font-family', "'Outfit', -apple-system, sans-serif");
        titleEl.textContent = titleText;
        g.appendChild(titleEl);

        let subEl = document.createElementNS(NS, 'text');
        subEl.setAttribute('x', nd.sx.toFixed(1));
        subEl.setAttribute('y', (nd.sy + 14).toFixed(1));
        subEl.setAttribute('text-anchor', 'middle');
        subEl.setAttribute('fill', pal.subColor);
        subEl.setAttribute('font-size', isGroupsMode ? '9.8' : '10.2');
        subEl.setAttribute('font-family', "'Fira Code', ui-monospace, monospace");
        subEl.textContent = subText;
        g.appendChild(subEl);

        let tooltip = document.createElementNS(NS, 'title');
        tooltip.textContent = nd.isGroupNode
            ? `${nd.shortTitle} (${nd.set_type})\n${nd.subtitle}\nClick to inspect all generated sets & reducers.`
            : `${nd.shortTitle} (${nd.set_type})\nWords: {${(nd.words || []).join(', ')}}`;
        g.appendChild(tooltip);

        g.addEventListener('click', (ev) => {
            ev.stopPropagation();
            selectedDiagramNodeId = nd.id;
            if (isGroupsMode) inspectGroupNode(nd);
            else inspectNode(nd);
            drawDiagramSvg();
        });

        gNodes.appendChild(g);
    }
    svg.appendChild(gNodes);

    // Click empty background -> clear focus highlight
    svg.addEventListener('click', () => {
        if (selectedDiagramNodeId !== null) {
            selectedDiagramNodeId = null;
            drawDiagramSvg();
        }
    });

    // Smooth Drag-to-Pan & Wheel-to-Zoom
    let dragging = false;
    let lastClientX = 0, lastClientY = 0;
    svg.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('g[style*="pointer"]')) return;
        dragging = true;
        lastClientX = ev.clientX;
        lastClientY = ev.clientY;
        svg.style.cursor = 'grabbing';
        svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener('pointermove', (ev) => {
        if (!dragging) return;
        let rect = svg.getBoundingClientRect();
        let scaleX = (bounds.width / st.zoom) / Math.max(1, rect.width);
        let scaleY = (bounds.height / st.zoom) / Math.max(1, rect.height);
        st.panX += (ev.clientX - lastClientX) * scaleX;
        st.panY += (ev.clientY - lastClientY) * scaleY;
        lastClientX = ev.clientX;
        lastClientY = ev.clientY;
        let curVbW = bounds.width / st.zoom;
        let curVbH = bounds.height / st.zoom;
        let curCx = bounds.minX + bounds.width / 2 - st.panX;
        let curCy = bounds.minY + bounds.height / 2 - st.panY;
        svg.setAttribute('viewBox', `${(curCx - curVbW / 2).toFixed(1)} ${(curCy - curVbH / 2).toFixed(1)} ${curVbW.toFixed(1)} ${curVbH.toFixed(1)}`);
    });
    const endDrag = () => {
        dragging = false;
        svg.style.cursor = 'grab';
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    svg.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        let factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
        st.zoom = Math.max(0.45, Math.min(3.5, st.zoom * factor));
        drawDiagramSvg();
    }, { passive: false });

    container.innerHTML = '';
    container.appendChild(svg);
}

// ==========================================
// 9. Diagram Toolbar, Fullscreen Fix & Initial Boot
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    let btnWqo = document.getElementById('btn-graph-wqo');
    let btnLin = document.getElementById('btn-graph-lineage');
    let btnGrp = document.getElementById('btn-graph-groups');
    let btnSelfMix = document.getElementById('btn-graph-self-mixed');
    let btnRep = document.getElementById('btn-graph-replacers');
    let btnAbs = document.getElementById('btn-graph-absorbed');
    let btnFit = document.getElementById('btn-graph-fit');
    let btnFull = document.getElementById('btn-graph-fullscreen');
    let btnExitFull = document.getElementById('btn-exit-fullscreen');
    let gridContainer = document.querySelector('.graph-grid-container');

    if (btnWqo) btnWqo.addEventListener('click', () => renderInteractiveDiagram('wqo'));
    if (btnLin) btnLin.addEventListener('click', () => renderInteractiveDiagram('lineage'));
    if (btnGrp) btnGrp.addEventListener('click', () => renderInteractiveDiagram('groups'));
    if (btnSelfMix) btnSelfMix.addEventListener('click', () => {
        showSelfAndMixedGroups = !showSelfAndMixedGroups;
        renderInteractiveDiagram('groups');
    });
    if (btnRep) btnRep.addEventListener('click', () => {
        showReplacerEdges = !showReplacerEdges;
        renderInteractiveDiagram(currentGraphMode === 'groups' ? 'groups' : 'lineage');
    });
    if (btnAbs) btnAbs.addEventListener('click', () => {
        showAbsorbedInLineage = !showAbsorbedInLineage;
        renderInteractiveDiagram('lineage');
    });
    if (btnFit) btnFit.addEventListener('click', () => {
        if (currentDiagramState) {
            currentDiagramState.panX = 0;
            currentDiagramState.panY = 0;
            currentDiagramState.zoom = 1;
            drawDiagramSvg();
        }
    });

    function setFullscreen(enable) {
        if (!gridContainer) return;
        gridContainer.classList.toggle('fullscreen', enable);
        if (btnExitFull) btnExitFull.classList.toggle('hidden', !enable);
        if (btnFull) btnFull.innerHTML = enable ? '✖ Exit Fullscreen' : '⛶ Fullscreen';
        if (enable) {
            try {
                if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                    document.documentElement.requestFullscreen().catch(() => {});
                }
            } catch (e) {}
        } else {
            try {
                if (document.fullscreenElement && document.exitFullscreen) {
                    document.exitFullscreen().catch(() => {});
                }
            } catch (e) {}
        }
    }

    if (btnFull) btnFull.addEventListener('click', () => {
        setFullscreen(!gridContainer.classList.contains('fullscreen'));
    });
    if (btnExitFull) btnExitFull.addEventListener('click', () => setFullscreen(false));

    let btnCloseModal = document.getElementById('btn-close-proof-modal');
    let proofModalEl = document.getElementById('proof-detail-modal');
    if (btnCloseModal) btnCloseModal.addEventListener('click', closeProofDetailModal);
    if (proofModalEl) {
        proofModalEl.addEventListener('click', (e) => {
            if (e.target === proofModalEl) closeProofDetailModal();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (proofModalEl && !proofModalEl.classList.contains('hidden')) {
                closeProofDetailModal();
                return;
            }
            if (gridContainer && gridContainer.classList.contains('fullscreen')) {
                setFullscreen(false);
            }
        }
    });

    // Boot with a clean certified Zero-Bordered 2-block preset and auto-compute immediately
    load_blocks_to_ui([['0100', '0010'], ['101']]);
    runComputeWithSpinner();
});
