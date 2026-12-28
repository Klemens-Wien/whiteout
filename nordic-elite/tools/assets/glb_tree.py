import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from glb import Glb
def write_tree(path, V, U, T, N):
    g = Glb(); m = g.mesh('tree', V, N, T, U); g.node(name='tree', mesh=m); g.write(path)
