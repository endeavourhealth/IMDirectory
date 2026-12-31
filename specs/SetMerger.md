# Set Import and Merger Requirements

## Function Requirements

1. From the ECLBuilder editor the user should be able to import another set into the 'home' set.
2. The user should be able to select a set using the standard directorySearch Dialog approach.

## Technical constraints

1. button alongside the other ecl builder buttons.
1. Use the DirectorySearchDialog to select a set. Only sets are provided by filter. The root entity for the tree
   is http://endhealth.info/im#QueryConceptSets
2. The IMAPI /protected/queryFromSet is used to retrieve a query definition from the selected set. The merge query
   method is then called.
3. the remove duplicate method is then called.

### Merge query method (home, imported)

If the home query has an OR, then use the addOr method
else if the home query does not have an or then
Create a top level or and add the home query as the first or clause in the new home query value.
Then use addOr method.

addOr method
if the imported query has ors,
then add the imported query 'ors' to the home query or.
else add the imported query as an additional or.
