# Hierarchy from ECL Editor

## Requirements

Currently, in the expression constraint editor, when a concept is being displayed it shows the concept term with a
hyperlink.

When the link is selected it launaches a seperate tab with all the details of the concept.

The requirements are that:

1. When the concept hyperlink is selected the screen should now have an additional section that shows the hierarchy
   position of the concept.
   This should operate in a similar way to the Members Comparison page.
2. The hover over should continue to display the details of the concept as now.
3. The user should be able to ctrl/click to see the foll details in the same way as the single click does now
4. The user should be able to select a concept from the hierarchy and add as a sibling to the expression constraint
   clause's in list
5. When navigating the parents of a concept, the use should be able to add the parent also to the expression constraint
   clause's in list

## Technical requirements

The ECLExpressionConstraint.vue component is the screen for the modified behaviour.

MemberComparison.vue is the component that behaves in a similar way when a concept hyperlink is clicked.

if a user selects a concept from the hierarchy navigator shown when a concept is selected IN ECLExpressionConstraint
then one of the 2 actions should occur

For requirement 4

1. If query.is.iri exists and "in" does not exist then an "in" array should be created containing the original is iri
   and name should be added and a new entry created

For example if the concept "newconcept" was selected"
{
"is" : {  
"entails" : "<<",
"iri" : "http//snomed.info/sct#originalConcept",
"name": "Original Concept"
}
}
would become
{  
"is" : {
"entails" : "<<",
"in" : [
{
"iri": "http://snomed.info/sct#originalConcept",
"name": "Original concept"
},
{
"iri": "http://snomed.info/sct#newConcept",
"name": "New concept"
}
]
}
}

2. If query.is.in already exists then insert the new concept in the in list immediately before the concept the user had
   clicked on.
3. 

 
