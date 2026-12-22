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

## Technical requirements

The ECLExpressionConstraint.vue component is the screen for the modified behaviour.

MemberComparison.vue is the component that behaves in a similar way when a concept hyperlink is clicked.


 
