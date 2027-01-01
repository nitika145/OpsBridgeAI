# OpsBridge AI — Testing & Validation

This document describes the controlled scenario tests used to evaluate OpsBridge AI's
operational exception detection and AI-assisted investigation workflow.

> **Test-data note:** The scenarios below use synthetic warehouse/order data. They are
> intended for prototype validation and do not represent production transactions or
> independently verified business outcomes.

## 1. Testing objectives

The tests evaluate whether OpsBridge AI can:

- Detect inconsistencies across order, inventory, and dispatch datasets.
- Retrieve evidence from each data source independently.
- Distinguish verified facts from possible explanations.
- Use relevant operational runbooks to guide investigation.
- Recommend safe next steps without taking unapproved corrective action.
- Identify gaps in its own investigation when evidence is missing.

## 2. Dataset format

The scenario dataset uses three CSV files with these exact column names:

| File | Columns |
|---|---|
| `orders.csv` | `order_id`, `quantity` |
| `inventory.csv` | `order_id`, `available_quantity` |
| `dispatch.csv` | `order_id`, `dispatched_quantity` |

Upload the files using the corresponding dataset types: `orders`, `inventory`, and
`dispatch`.

## 3. Scenario test matrix

| Test ID | Order ID | Scenario | Input evidence | Expected classification |
|---|---|---|---|---|
| T-001 | `ORD-3001` | Normal fulfilment | Ordered 100; available 100; dispatched 100 | No exception |
| T-002 | `ORD-3002` | Partial dispatch | Ordered 120; available 120; dispatched 75 | Quantity mismatch / incomplete fulfilment |
| T-003 | `ORD-3003` | Insufficient inventory | Ordered 80; available 35; dispatched 35 | Insufficient inventory and quantity mismatch |
| T-004 | `ORD-3004` | Over-dispatch | Ordered 50; available 70; dispatch records 50 and 20 | Over-dispatch of 20 units |
| T-005 | `ORD-3005` | Missing inventory record | Order exists; no inventory row; no dispatch row | Missing inventory |
| T-006 | `ORD-3006` | No dispatch recorded | Ordered 60; available 60; no dispatch row | Unfulfilled / no dispatch recorded |
| T-007 | `ORD-9998` | Dispatch references unknown order | No order row; no inventory row; dispatch of 10 | Unknown-order dispatch |

**Important:** The exact exception labels depend on the application's current detection rules.
For example, a missing dispatch row may or may not be classified as a quantity mismatch.
The expected classifications above describe the intended business interpretation.

## 4. Investigation results observed

### T-004 — Over-dispatch investigation (`ORD-3004`)

**Input evidence**

- Order quantity: 50 units.
- Available inventory: 70 units.
- Dispatch records: 50 units and 20 units.
- Total recorded dispatch: 70 units.

**Observed agent behaviour**

The agent correctly calculated that recorded dispatch exceeded the order quantity by
20 units. It reported the available inventory and dispatch evidence, consulted the
over-dispatch runbook (KB003), and recommended checking order approval, dispatch
transaction details, and physical inventory before correcting records.

**Assessment: Passed for identifying the over-dispatch.**

The two dispatch rows do not, by themselves, prove that one transaction is a duplicate.
They may represent separate shipments. Transaction IDs, timestamps, and approval records
are needed to establish the cause. The agent should not automatically reverse a dispatch.

### T-007 — Unknown-order dispatch investigation (`ORD-9998`)

**Input evidence**

- Order record: not found.
- Inventory record: not found.
- Dispatch record: 10 units.

**Observed agent behaviour**

The assistant reported that no order record was found, but it did not surface the
10-unit dispatch record.

**Assessment: Improvement required.**

The investigation should query order, inventory, and dispatch sources independently.
A missing order must not prevent the agent from checking dispatch history.

**Expected investigation outcome**

- Order: not found.
- Inventory: not found.
- Dispatch: 10 units recorded.
- Classification: unknown-order dispatch.
- Possible explanations: incorrect order reference, unauthorized dispatch, or incomplete
  order synchronization. These are hypotheses, not verified causes.
- Recommended action: verify the dispatch transaction ID, source system, authorization,
  and physical shipment. Do not automatically reverse the transaction.

## 5. Agent investigation quality checklist

Use this checklist when reviewing an investigation report:

- [ ] Queries order details.
- [ ] Queries inventory independently of order lookup.
- [ ] Queries dispatch history independently of order lookup.
- [ ] Includes all relevant returned records in its evidence.
- [ ] Calculates totals and discrepancies correctly.
- [ ] Separates verified facts from hypotheses.
- [ ] Identifies missing evidence and uncertainty.
- [ ] Uses a runbook only when a relevant runbook is actually retrieved.
- [ ] Does not invent transaction IDs, timestamps, owners, deadlines, or approvals.
- [ ] Recommends verification before consequential corrective action.
- [ ] Keeps corrective actions subject to human approval.

## 6. Recommended regression tests

After changing the investigation workflow, rerun at least these cases:

1. `ORD-3004`: confirm that the agent still identifies 70 dispatched against 50 ordered.
2. `ORD-9998`: confirm that the agent finds the 10-unit dispatch even though the order is missing.
3. `ORD-3001`: confirm that a normal fulfilled order is not incorrectly flagged.
4. An order with no dispatch row: confirm that the agent distinguishes no recorded dispatch
   from a missing order.
5. An order with multiple dispatch rows: confirm that the agent reports the aggregate and
   does not assume duplicate transactions without transaction-level evidence.

Record the date, application version, input dataset version, observed output, and pass/fail
result for each regression run.

## 7. Safety and validation boundaries

OpsBridge AI is an investigation and decision-support prototype. Its findings depend on
the completeness and accuracy of the supplied datasets and configured tools.

- A detected discrepancy is not automatically proof of its root cause.
- Missing records in a dataset do not prove that an event never occurred.
- Recommendations should be evidence-linked and clearly distinguish facts from hypotheses.
- Keep the investigation workflow read-only unless an explicitly approved action workflow
  has been implemented and tested.
- Require human review before changing orders, inventory, dispatch records, or notifying
  customers.

## 8. Test data

The synthetic scenario CSV files are provided separately:

- `orders.csv`
- `inventory.csv`
- `dispatch.csv`

They can be uploaded through the application's dataset upload workflow using the dataset
types listed in Section 2.
