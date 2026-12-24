# ECL Expression Constraint Editor design changes

## Objectives

To improve the use of screen estate in the Expression constraint editor.

To improve consistency for expression constraints that contain lists

# UI design changes

## Background

ECL Expression constraint Editor manages a query clause based on the IMQ Query class that contains two main properties:

1. Query.is which is used to indicate the concept or set of concepts that the expression constraint is applied to.
2. Query.where which is used to indicate a filter against the attributes of the concept

In addition Query.is operates in one of two ways

1. A single concept with a single "iri" property and optional entails property.
2. A set of concepts in a "in" list with an optoinal entails property that applies to them all.

Currently, if the Query has a single concept then the ConceptSelector is called. If there are multiple concepts then
they are displayed in a list.

## Proposed changes

A query clause is referred to as "match"

If the Query has a single concept (Query.is.iri) then the editor by default should display the concept in the same way
that the current in list is displayed i.e. Always in list mode and supports clicking to show tree and add concept etc
with deletion.

Each item in the list should be subject to delete and edit.

Edit will bring up the concept selector for that item.

Delete removes the item if there is more than one item in the "in" list.

If there is only one concept (i.e. is.iri) then delete will remove the query i.e. deleteMatch

The main button for adding an attribute should be aligned with the top item in the list.

The main button for adding a concept to the list should be aligned with the last item in the list.
